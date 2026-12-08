package com.example.rentalroom.invoice;

import com.example.rentalroom.billing.BillingCalculator;
import com.example.rentalroom.billing.BillingInput;
import com.example.rentalroom.billing.FeeItem;
import com.example.rentalroom.billing.BillingResult;
import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.contract.Contract;
import com.example.rentalroom.contract.ContractService;
import com.example.rentalroom.invoice.dto.GenerateInvoicesResponse;
import com.example.rentalroom.invoice.dto.InvoiceDetail;
import com.example.rentalroom.invoice.dto.InvoiceLineResponse;
import com.example.rentalroom.invoice.dto.InvoiceSummary;
import com.example.rentalroom.invoice.dto.SkippedRoom;
import com.example.rentalroom.reading.MeterReading;
import com.example.rentalroom.reading.MeterReadingRepository;
import com.example.rentalroom.reading.PreviousReading;
import com.example.rentalroom.reading.ReadingService;
import com.example.rentalroom.room.Room;
import com.example.rentalroom.room.RoomFeeService;
import com.example.rentalroom.room.RoomRepository;
import com.example.rentalroom.settings.SettingsService;
import com.example.rentalroom.settings.dto.BillingSettingsResponse;
import com.example.rentalroom.vehicle.VehicleFeeService;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class InvoiceService {

    private static final DateTimeFormatter MONTH_YEAR = DateTimeFormatter.ofPattern("MM/yyyy");

    private final InvoiceRepository invoiceRepository;
    private final RoomRepository roomRepository;
    private final ContractService contractService;
    private final ReadingService readingService;
    private final MeterReadingRepository meterReadingRepository;
    private final SettingsService settingsService;
    private final BillingCalculator billingCalculator;
    private final RoomFeeService roomFeeService;
    private final VehicleFeeService vehicleFeeService;

    public InvoiceService(InvoiceRepository invoiceRepository, RoomRepository roomRepository,
            ContractService contractService, ReadingService readingService,
            MeterReadingRepository meterReadingRepository, SettingsService settingsService,
            BillingCalculator billingCalculator, RoomFeeService roomFeeService,
            VehicleFeeService vehicleFeeService) {
        this.roomFeeService = roomFeeService;
        this.vehicleFeeService = vehicleFeeService;
        this.invoiceRepository = invoiceRepository;
        this.roomRepository = roomRepository;
        this.contractService = contractService;
        this.readingService = readingService;
        this.meterReadingRepository = meterReadingRepository;
        this.settingsService = settingsService;
        this.billingCalculator = billingCalculator;
    }

    /**
     * Creates an invoice for every room that can be billed in the period; the other rooms are returned
     * with the reason. One bad room never cancels the batch.
     *
     * Eligibility is decided with plain checks BEFORE anything that could throw from another @Transactional
     * bean: such an exception would mark this shared transaction rollback-only even if caught here.
     * Only the calculator (not transactional) may throw inside the try/catch.
     */
    @Transactional
    public GenerateInvoicesResponse generate(YearMonth period) {
        return generate(period, null);
    }

    /**
     * Same as {@link #generate(YearMonth)}, limited to one room when roomId is not null (room detail page).
     * The room is looked up with the repository, not RoomService: a not-found thrown from another
     * @Transactional bean would mark this transaction rollback-only (see above).
     */
    @Transactional
    public GenerateInvoicesResponse generate(YearMonth period, Long roomId) {
        List<Room> rooms = roomId == null
                ? roomRepository.findAllByOrderByCodeAsc()
                : List.of(roomRepository.findById(roomId)
                        .orElseThrow(() -> BusinessException.notFound("Không tìm thấy phòng")));
        BillingSettingsResponse settings = settingsService.get();
        List<InvoiceSummary> created = new ArrayList<>();
        List<SkippedRoom> skipped = new ArrayList<>();

        for (Room room : rooms) {
            if (invoiceRepository.existsByRoomIdAndPeriod(room.getId(), period)) {
                skipped.add(new SkippedRoom(room.getCode(), "Đã có hoá đơn"));
                continue;
            }
            List<Contract> contracts = contractService.findOverlapping(room.getId(), period);
            if (contracts.isEmpty()) {
                skipped.add(new SkippedRoom(room.getCode(), "Không có hợp đồng trong tháng"));
                continue;
            }
            if (contracts.size() > 1) {
                skipped.add(new SkippedRoom(room.getCode(),
                        "Có nhiều hợp đồng trong tháng (đổi người thuê giữa tháng) — chưa hỗ trợ"));
                continue;
            }
            Optional<MeterReading> reading = meterReadingRepository.findByRoomIdAndPeriod(room.getId(), period);
            if (reading.isEmpty()) {
                skipped.add(new SkippedRoom(room.getCode(), "Chưa nhập chỉ số tháng " + period.format(MONTH_YEAR)));
                continue;
            }

            try {
                Invoice invoice = invoiceRepository
                        .save(buildInvoice(room, contracts.get(0), period, reading.get(), settings));
                created.add(toSummary(invoice));
            } catch (BusinessException e) {
                skipped.add(new SkippedRoom(room.getCode(), e.getMessage()));
            }
        }
        return new GenerateInvoicesResponse(created, skipped);
    }

    @Transactional(readOnly = true)
    public List<InvoiceSummary> list(YearMonth period) {
        return invoiceRepository.findAllByPeriodOrderByRoomCodeAsc(period).stream().map(this::toSummary).toList();
    }

    /** Every invoice of one room, newest month first. */
    @Transactional(readOnly = true)
    public List<InvoiceSummary> listByRoom(Long roomId) {
        if (!roomRepository.existsById(roomId)) {
            throw BusinessException.notFound("Không tìm thấy phòng");
        }
        return invoiceRepository.findAllByRoomIdOrderByPeriodDesc(roomId).stream().map(this::toSummary).toList();
    }

    @Transactional(readOnly = true)
    public InvoiceDetail get(Long id) {
        return toDetail(getEntity(id));
    }

    @Transactional
    public InvoiceDetail markPaid(Long id) {
        Invoice invoice = getEntity(id);
        if (invoice.getStatus() == InvoiceStatus.PAID) {
            throw BusinessException.conflict("Hoá đơn đã được thanh toán");
        }
        invoice.markPaid();
        return toDetail(invoice);
    }

    /** Only an unpaid invoice can be deleted; its lines are removed with it (cascade). */
    @Transactional
    public void delete(Long id) {
        Invoice invoice = getEntity(id);
        if (invoice.getStatus() == InvoiceStatus.PAID) {
            throw BusinessException.conflict("Hoá đơn đã thanh toán, không thể xoá");
        }
        invoiceRepository.delete(invoice);
    }

    private Invoice getEntity(Long id) {
        return invoiceRepository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("Không tìm thấy hoá đơn"));
    }

    private Invoice buildInvoice(Room room, Contract contract, YearMonth period, MeterReading reading,
            BillingSettingsResponse settings) {
        PreviousReading previous = readingService.findPrevious(contract, period);
        // Shared fees first, then the fees of this room only (B4), then parking of the people's vehicles.
        // feesOf and feesFor never throw (see generate about rollback-only).
        List<FeeItem> fees = new ArrayList<>(settings.fixedFees());
        fees.addAll(roomFeeService.feesOf(room.getId()));
        fees.addAll(vehicleFeeService.feesFor(room.getId(), period));
        BillingResult result = billingCalculator.calculate(new BillingInput(
                contract.getMonthlyRent(),
                previous.electricity(), reading.getElectricity(),
                previous.water(), reading.getWater(),
                settings.electricityPrice(), settings.waterPrice(), fees));
        return new Invoice(room, contract, period, contract.getTenant().getFullName(),
                previous.electricity(), reading.getElectricity(), previous.water(), reading.getWater(),
                result.lines(), result.total());
    }

    private InvoiceSummary toSummary(Invoice invoice) {
        return new InvoiceSummary(invoice.getId(), invoice.getRoom().getId(), invoice.getRoom().getCode(),
                invoice.getTenantName(),
                invoice.getPeriod(), invoice.getTotal(), invoice.getStatus());
    }

    private InvoiceDetail toDetail(Invoice invoice) {
        List<InvoiceLineResponse> lines = invoice.getLines().stream()
                .map(line -> new InvoiceLineResponse(line.getType(), line.getDescription(), line.getQuantity(),
                        line.getUnitPrice(), line.getAmount()))
                .toList();
        return new InvoiceDetail(invoice.getId(), invoice.getRoom().getCode(), invoice.getTenantName(),
                invoice.getPeriod(), invoice.getElectricityOld(), invoice.getElectricityNew(),
                invoice.getWaterOld(), invoice.getWaterNew(), lines, invoice.getTotal(), invoice.getStatus(),
                invoice.getPaidAt());
    }
}
