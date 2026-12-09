package com.example.rentalroom.reading;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.contract.Contract;
import com.example.rentalroom.contract.ContractService;
import com.example.rentalroom.document.DocumentService;
import com.example.rentalroom.document.OwnerType;
import com.example.rentalroom.invoice.InvoiceRepository;
import com.example.rentalroom.reading.dto.ReadingRow;
import com.example.rentalroom.reading.dto.SaveReadingRequest;
import com.example.rentalroom.reading.dto.SaveReadingResponse;
import com.example.rentalroom.room.Room;
import com.example.rentalroom.room.RoomRepository;
import com.example.rentalroom.room.RoomService;
import java.text.NumberFormat;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReadingService {

    private static final DateTimeFormatter MONTH_YEAR = DateTimeFormatter.ofPattern("MM/yyyy");
    private static final int SPIKE_FACTOR = 3;

    private final MeterReadingRepository meterReadingRepository;
    private final RoomRepository roomRepository;
    private final RoomService roomService;
    private final ContractService contractService;
    private final InvoiceRepository invoiceRepository;
    private final DocumentService documentService;

    public ReadingService(MeterReadingRepository meterReadingRepository, RoomRepository roomRepository,
            RoomService roomService, ContractService contractService, InvoiceRepository invoiceRepository,
            DocumentService documentService) {
        this.invoiceRepository = invoiceRepository;
        this.documentService = documentService;
        this.meterReadingRepository = meterReadingRepository;
        this.roomRepository = roomRepository;
        this.roomService = roomService;
        this.contractService = contractService;
    }

    /** Rooms that have exactly one contract in the period, sorted by room code. */
    @Transactional(readOnly = true)
    public List<ReadingRow> listForPeriod(YearMonth period) {
        List<ReadingRow> rows = new ArrayList<>();
        for (Room room : roomRepository.findAllByOrderByCodeAsc()) {
            List<Contract> contracts = contractService.findOverlapping(room.getId(), period);
            if (contracts.size() == 1) {
                rows.add(toRow(contracts.get(0), period));
            }
        }
        return withPhotoCounts(rows);
    }

    @Transactional
    public SaveReadingResponse save(Long roomId, YearMonth period, SaveReadingRequest request) {
        Room room = roomService.getEntity(roomId);
        rejectIfLocked(room, period);
        Contract contract = getSingleContract(room, period);

        PreviousReading previous = findPrevious(contract, period);
        if (request.electricity() < previous.electricity()) {
            throw decreaseError("điện", request.electricity(), previous.electricity());
        }
        if (request.water() < previous.water()) {
            throw decreaseError("nước", request.water(), previous.water());
        }

        Optional<MeterReading> existing = meterReadingRepository.findByRoomIdAndPeriod(roomId, period);
        if (existing.isPresent()) {
            existing.get().update(request.electricity(), request.water());
        } else {
            meterReadingRepository.save(new MeterReading(room, period, request.electricity(), request.water()));
        }

        List<String> warnings = buildWarnings(contract, period, previous, request);
        return new SaveReadingResponse(withPhotoCounts(List.of(toRow(contract, period))).get(0), warnings);
    }

    /**
     * The latest saved reading of the room from the contract's start month up to (not including) the period.
     * Months without a reading are skipped. With no saved reading, the contract's start readings are used.
     */
    @Transactional(readOnly = true)
    public PreviousReading findPrevious(Contract contract, YearMonth period) {
        return findPreviousSavedReading(contract, period)
                .map(reading -> new PreviousReading(reading.getElectricity(), reading.getWater()))
                .orElseGet(() -> new PreviousReading(contract.getStartElectricity(), contract.getStartWater()));
    }

    private Optional<MeterReading> findPreviousSavedReading(Contract contract, YearMonth period) {
        YearMonth contractStart = YearMonth.from(contract.getStartDate());
        return meterReadingRepository
                .findLatestBefore(contract.getRoom().getId(), contractStart, period, Limit.of(1))
                .stream()
                .findFirst();
    }

    /**
     * A reading is locked once the room has an invoice for the same month or a later one:
     * a later invoice uses this reading as its "old" value.
     */
    private void rejectIfLocked(Room room, YearMonth period) {
        invoiceRepository.findPeriodsFrom(room.getId(), period, Limit.of(1)).stream().findFirst()
                .ifPresent(invoicePeriod -> {
                    throw BusinessException.conflict("Đã lập hoá đơn tháng " + invoicePeriod.format(MONTH_YEAR)
                            + " cho phòng " + room.getCode() + ". Xoá hoá đơn trước khi sửa chỉ số.");
                });
    }

    private Contract getSingleContract(Room room, YearMonth period) {
        List<Contract> contracts = contractService.findOverlapping(room.getId(), period);
        String month = period.format(MONTH_YEAR);
        if (contracts.isEmpty()) {
            throw BusinessException.badRequest("Phòng " + room.getCode() + " không có hợp đồng trong tháng " + month);
        }
        if (contracts.size() > 1) {
            throw BusinessException.badRequest("Phòng " + room.getCode() + " có nhiều hợp đồng trong tháng " + month
                    + ", chưa hỗ trợ nhập chỉ số");
        }
        return contracts.get(0);
    }

    private BusinessException decreaseError(String meterName, long newValue, long previousValue) {
        return BusinessException.badRequest("Chỉ số " + meterName + " mới (" + newValue + ") nhỏ hơn chỉ số trước ("
                + previousValue + "). Nếu đã thay công tơ, hãy liên hệ để xử lý thủ công.");
    }

    private List<String> buildWarnings(Contract contract, YearMonth period, PreviousReading previous,
            SaveReadingRequest request) {
        List<String> warnings = new ArrayList<>();
        // Without a saved reading the previous value is the contract start: there is no "last month" usage.
        Optional<MeterReading> previousSaved = findPreviousSavedReading(contract, period);
        if (previousSaved.isEmpty()) {
            return warnings;
        }
        PreviousReading beforePrevious = findPrevious(contract, previousSaved.get().getPeriod());

        addSpikeWarning(warnings, "Điện", "kWh", request.electricity() - previous.electricity(),
                previous.electricity() - beforePrevious.electricity());
        addSpikeWarning(warnings, "Nước", "m³", request.water() - previous.water(),
                previous.water() - beforePrevious.water());
        return warnings;
    }

    private void addSpikeWarning(List<String> warnings, String name, String unit, long usage, long lastUsage) {
        if (lastUsage > 0 && usage > SPIKE_FACTOR * lastUsage) {
            NumberFormat format = NumberFormat.getIntegerInstance(Locale.forLanguageTag("vi-VN"));
            warnings.add(name + " dùng " + format.format(usage) + " " + unit + ", gấp hơn " + SPIKE_FACTOR
                    + " lần tháng trước (" + format.format(lastUsage) + " " + unit + ") — kiểm tra lại chỉ số");
        }
    }

    private ReadingRow toRow(Contract contract, YearMonth period) {
        Room room = contract.getRoom();
        PreviousReading previous = findPrevious(contract, period);
        Optional<MeterReading> current = meterReadingRepository.findByRoomIdAndPeriod(room.getId(), period);
        return new ReadingRow(room.getId(), room.getCode(), contract.getTenant().getFullName(),
                previous.electricity(), previous.water(),
                current.map(MeterReading::getElectricity).orElse(null),
                current.map(MeterReading::getWater).orElse(null),
                invoiceRepository.existsByRoomIdAndPeriodGreaterThanEqual(room.getId(), period),
                current.map(MeterReading::getId).orElse(null), 0);
    }

    /** Fills photoCount of every saved row with one grouped query (no query per row). */
    private List<ReadingRow> withPhotoCounts(List<ReadingRow> rows) {
        List<Long> readingIds = rows.stream().map(ReadingRow::readingId).filter(Objects::nonNull).toList();
        Map<Long, Long> counts = documentService.countByOwners(OwnerType.READING, readingIds);
        return rows.stream()
                .map(row -> row.readingId() == null ? row : new ReadingRow(row.roomId(), row.roomCode(), row.tenantName(),
                        row.previousElectricity(), row.previousWater(), row.electricity(), row.water(), row.locked(),
                        row.readingId(), counts.getOrDefault(row.readingId(), 0L)))
                .toList();
    }
}
