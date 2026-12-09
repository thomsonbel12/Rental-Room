package com.example.rentalroom.reading;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.contract.Contract;
import com.example.rentalroom.contract.ContractRepository;
import com.example.rentalroom.invoice.InvoiceService;
import com.example.rentalroom.reading.dto.ReadingRow;
import com.example.rentalroom.reading.dto.SaveReadingRequest;
import com.example.rentalroom.reading.dto.SaveReadingResponse;
import com.example.rentalroom.room.Room;
import com.example.rentalroom.room.RoomRepository;
import com.example.rentalroom.tenant.Tenant;
import com.example.rentalroom.tenant.TenantRepository;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;

/**
 * Uses the real database (rolled back after each test) because the "previous reading" rule
 * lives in a repository query that a mock would not prove.
 */
@SpringBootTest
@Transactional
class ReadingServiceTest {

    private static final YearMonth DEC = YearMonth.of(2026, 12);
    private static final YearMonth JAN = YearMonth.of(2027, 1);
    private static final YearMonth FEB = YearMonth.of(2027, 2);

    @Autowired
    ReadingService readingService;

    @Autowired
    InvoiceService invoiceService;

    @Autowired
    MeterReadingRepository meterReadingRepository;

    @Autowired
    ContractRepository contractRepository;

    @Autowired
    RoomRepository roomRepository;

    @Autowired
    TenantRepository tenantRepository;

    Room room;
    Tenant tenant;
    Contract contract;

    @BeforeEach
    void setUp() {
        room = roomRepository.save(new Room("P101", 2_500_000, null));
        tenant = tenantRepository.save(new Tenant("Nguyễn Văn A", "0901234567", null));
        contract = contractRepository.save(
                new Contract(room, tenant, LocalDate.of(2026, 12, 15), 2_500_000, 0, 1200, 340, null));
    }

    private SaveReadingResponse save(YearMonth period, long electricity, long water) {
        return readingService.save(room.getId(), period, new SaveReadingRequest(electricity, water));
    }

    @Test
    void previousComesFromContractStartInFirstMonth() {
        assertThat(readingService.findPrevious(contract, DEC)).isEqualTo(new PreviousReading(1200, 340));
    }

    @Test
    void previousComesFromLastReadingAfterFirstMonth() {
        save(DEC, 1325, 352);

        assertThat(readingService.findPrevious(contract, JAN)).isEqualTo(new PreviousReading(1325, 352));
    }

    @Test
    void previousSkipsGapMonths() {
        save(DEC, 1325, 352);

        assertThat(readingService.findPrevious(contract, FEB)).isEqualTo(new PreviousReading(1325, 352));
    }

    @Test
    void previousIgnoresReadingsBeforeContractStart() {
        // A reading of an earlier tenant's contract in the same room must not become the baseline.
        meterReadingRepository.save(new MeterReading(room, YearMonth.of(2026, 11), 900, 300));

        assertThat(readingService.findPrevious(contract, DEC)).isEqualTo(new PreviousReading(1200, 340));
    }

    @Test
    void previousPicksLatestAcrossYearBoundary() {
        meterReadingRepository.save(new MeterReading(room, DEC, 1325, 352));
        meterReadingRepository.save(new MeterReading(room, JAN, 1400, 360));

        assertThat(readingService.findPrevious(contract, FEB)).isEqualTo(new PreviousReading(1400, 360));
    }

    @Test
    void rejectsElectricityDecrease() {
        save(DEC, 1325, 352);

        assertThatThrownBy(() -> save(JAN, 1200, 360))
                .isInstanceOfSatisfying(BusinessException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(e.getMessage()).isEqualTo("Chỉ số điện mới (1200) nhỏ hơn chỉ số trước (1325). "
                            + "Nếu đã thay công tơ, hãy liên hệ để xử lý thủ công.");
                });
    }

    @Test
    void rejectsWaterDecrease() {
        save(DEC, 1325, 352);

        assertThatThrownBy(() -> save(JAN, 1400, 340))
                .isInstanceOfSatisfying(BusinessException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(e.getMessage()).isEqualTo("Chỉ số nước mới (340) nhỏ hơn chỉ số trước (352). "
                            + "Nếu đã thay công tơ, hãy liên hệ để xử lý thủ công.");
                });
    }

    @Test
    void acceptsReadingEqualToPrevious() {
        SaveReadingResponse response = save(DEC, 1200, 340);

        assertThat(response.row().electricity()).isEqualTo(1200);
        assertThat(response.warnings()).isEmpty();
    }

    @Test
    void rejectsRoomWithoutContractInPeriod() {
        assertThatThrownBy(() -> save(YearMonth.of(2026, 11), 1300, 350))
                .isInstanceOfSatisfying(BusinessException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(e.getMessage()).isEqualTo("Phòng P101 không có hợp đồng trong tháng 11/2026");
                });
    }

    @Test
    void rejectsRoomWithMoreThanOneContractInPeriod() {
        contract.end(LocalDate.of(2026, 12, 20));
        contractRepository.saveAndFlush(contract);
        contractRepository.save(new Contract(room, tenant, LocalDate.of(2026, 12, 21), 2_500_000, 0, 1300, 350, null));

        assertThatThrownBy(() -> save(DEC, 1400, 360))
                .isInstanceOfSatisfying(BusinessException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(e.getMessage()).isEqualTo(
                            "Phòng P101 có nhiều hợp đồng trong tháng 12/2026, chưa hỗ trợ nhập chỉ số");
                });
    }

    @Test
    void rejectsUnknownRoom() {
        assertThatThrownBy(() -> readingService.save(9999L, DEC, new SaveReadingRequest(1300, 350)))
                .isInstanceOfSatisfying(BusinessException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.NOT_FOUND);
                    assertThat(e.getMessage()).isEqualTo("Không tìm thấy phòng");
                });
    }

    @Test
    void warnsWhenUsageMoreThanTripleLastMonth() {
        save(DEC, 1325, 352); // December usage: 125 kWh
        long januaryReading = 1325 + 12_050;

        SaveReadingResponse response = save(JAN, januaryReading, 360);

        assertThat(response.warnings())
                .containsExactly("Điện dùng 12.050 kWh, gấp hơn 3 lần tháng trước (125 kWh) — kiểm tra lại chỉ số");
        assertThat(meterReadingRepository.findByRoomIdAndPeriod(room.getId(), JAN)).isPresent();
    }

    @Test
    void warnsAboutWaterSpikeAfterElectricityWarning() {
        save(DEC, 1325, 352); // December usage: 125 kWh, 12 m3

        SaveReadingResponse response = save(JAN, 1325 + 1000, 352 + 1500);

        assertThat(response.warnings()).containsExactly(
                "Điện dùng 1.000 kWh, gấp hơn 3 lần tháng trước (125 kWh) — kiểm tra lại chỉ số",
                "Nước dùng 1.500 m³, gấp hơn 3 lần tháng trước (12 m³) — kiểm tra lại chỉ số");
    }

    @Test
    void doesNotWarnAtExactlyTripleLastMonth() {
        save(DEC, 1325, 352); // 125 kWh

        SaveReadingResponse response = save(JAN, 1325 + 375, 352);

        assertThat(response.warnings()).isEmpty();
    }

    @Test
    void doesNotWarnWhenLastMonthUsageWasZero() {
        save(DEC, 1200, 340); // usage 0

        SaveReadingResponse response = save(JAN, 5000, 400);

        assertThat(response.warnings()).isEmpty();
    }

    @Test
    void noWarningWithoutHistory() {
        // Previous reading is the contract start, so there is no "last month" usage to compare with.
        SaveReadingResponse response = save(DEC, 9000, 340);

        assertThat(response.warnings()).isEmpty();
    }

    @Test
    void saveTwiceUpdatesInsteadOfDuplicating() {
        save(DEC, 1300, 350);
        save(DEC, 1325, 352);

        assertThat(meterReadingRepository.findAll()).hasSize(1);
        MeterReading stored = meterReadingRepository.findByRoomIdAndPeriod(room.getId(), DEC).orElseThrow();
        assertThat(stored.getElectricity()).isEqualTo(1325);
        assertThat(stored.getWater()).isEqualTo(352);
    }

    @Test
    void saveReturnsRowWithPreviousAndCurrent() {
        ReadingRow row = save(DEC, 1325, 352).row();

        Long readingId = meterReadingRepository.findByRoomIdAndPeriod(room.getId(), DEC).orElseThrow().getId();
        assertThat(row).isEqualTo(new ReadingRow(room.getId(), "P101", "Nguyễn Văn A", 1200, 340, 1325L, 352L, false,
                readingId, 0));
    }

    /** Saves a December reading and generates the invoice of the given period through the real service. */
    private void invoiceFor(YearMonth period) {
        if (period.equals(JAN)) {
            save(DEC, 1325, 352);
        }
        save(period, 1400, 360);
        invoiceService.generate(period);
    }

    @Test
    void readingLockedAfterInvoice() {
        save(DEC, 1325, 352);
        invoiceService.generate(DEC);

        assertThatThrownBy(() -> save(DEC, 1330, 353))
                .isInstanceOfSatisfying(BusinessException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(e.getMessage()).isEqualTo(
                            "Đã lập hoá đơn tháng 12/2026 cho phòng P101. Xoá hoá đơn trước khi sửa chỉ số.");
                });
        assertThat(meterReadingRepository.findByRoomIdAndPeriod(room.getId(), DEC).orElseThrow().getElectricity())
                .isEqualTo(1325);
    }

    @Test
    void earlierReadingLockedByLaterInvoice() {
        invoiceFor(JAN); // December reading stays editable only until January is invoiced; 2026-12 < 2027-01

        assertThatThrownBy(() -> save(DEC, 1330, 353))
                .isInstanceOfSatisfying(BusinessException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(e.getMessage()).isEqualTo(
                            "Đã lập hoá đơn tháng 01/2027 cho phòng P101. Xoá hoá đơn trước khi sửa chỉ số.");
                });
    }

    @Test
    void laterReadingIsNotLockedByEarlierInvoice() {
        save(DEC, 1325, 352);
        invoiceService.generate(DEC);

        SaveReadingResponse response = save(JAN, 1400, 360);

        assertThat(response.row().locked()).isFalse();
    }

    @Test
    void listMarksLockedRows() {
        save(DEC, 1325, 352);
        invoiceService.generate(DEC);

        assertThat(readingService.listForPeriod(DEC)).extracting(ReadingRow::locked).containsExactly(true);
    }

    @Test
    void listDoesNotLockRowsWithoutInvoice() {
        save(DEC, 1325, 352);

        assertThat(readingService.listForPeriod(DEC)).extracting(ReadingRow::locked).containsExactly(false);
    }

    @Test
    void listForPeriodShowsRoomsWithExactlyOneContractSortedByCode() {
        Room room102 = roomRepository.save(new Room("P102", 2_000_000, null));
        Tenant other = tenantRepository.save(new Tenant("Trần Thị B", "0912345678", null));
        contractRepository.save(new Contract(room102, other, LocalDate.of(2026, 1, 1), 2_000_000, 0, 50, 10, null));
        roomRepository.save(new Room("P100", 1_000_000, null)); // no contract: omitted
        save(DEC, 1325, 352);

        List<ReadingRow> rows = readingService.listForPeriod(DEC);

        assertThat(rows).containsExactly(
                new ReadingRow(room.getId(), "P101", "Nguyễn Văn A", 1200, 340, 1325L, 352L, false,
                        meterReadingRepository.findByRoomIdAndPeriod(room.getId(), DEC).orElseThrow().getId(), 0),
                new ReadingRow(room102.getId(), "P102", "Trần Thị B", 50, 10, null, null, false, null, 0));
    }
}
