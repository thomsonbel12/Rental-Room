package com.example.rentalroom.invoice;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.example.rentalroom.billing.LineType;
import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.contract.ContractService;
import com.example.rentalroom.contract.dto.ContractResponse;
import com.example.rentalroom.contract.dto.CreateContractRequest;
import com.example.rentalroom.contract.dto.EndContractRequest;
import com.example.rentalroom.invoice.dto.GenerateInvoicesResponse;
import com.example.rentalroom.invoice.dto.InvoiceDetail;
import com.example.rentalroom.invoice.dto.InvoiceLineResponse;
import com.example.rentalroom.invoice.dto.InvoiceSummary;
import com.example.rentalroom.invoice.dto.SkippedRoom;
import com.example.rentalroom.reading.MeterReading;
import com.example.rentalroom.reading.MeterReadingRepository;
import com.example.rentalroom.reading.ReadingService;
import com.example.rentalroom.reading.dto.SaveReadingRequest;
import com.example.rentalroom.room.RoomFeeService;
import com.example.rentalroom.room.RoomRepository;
import com.example.rentalroom.room.RoomService;
import com.example.rentalroom.room.dto.RoomFeesRequest;
import com.example.rentalroom.room.dto.RoomRequest;
import com.example.rentalroom.room.dto.RoomResponse;
import com.example.rentalroom.settings.SettingsService;
import com.example.rentalroom.settings.dto.BillingSettingsRequest;
import com.example.rentalroom.settings.dto.FixedFeeRequest;
import com.example.rentalroom.tenant.TenantService;
import com.example.rentalroom.tenant.dto.TenantRequest;
import com.example.rentalroom.tenant.dto.TenantResponse;
import com.example.rentalroom.vehicle.VehicleService;
import com.example.rentalroom.vehicle.VehicleType;
import com.example.rentalroom.vehicle.dto.VehicleRequest;
import com.example.rentalroom.vehicle.dto.VehicleResponse;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

/** Real services and database (rolled back after each test): invoices glue together every earlier feature. */
@SpringBootTest
@Transactional
class InvoiceServiceTest {

    private static final YearMonth DEC = YearMonth.of(2026, 12);

    @Autowired
    InvoiceService invoiceService;

    @Autowired
    InvoiceRepository invoiceRepository;

    @Autowired
    RoomService roomService;

    @Autowired
    RoomRepository roomRepository;

    @Autowired
    TenantService tenantService;

    @Autowired
    ContractService contractService;

    @Autowired
    ReadingService readingService;

    @Autowired
    MeterReadingRepository meterReadingRepository;

    @Autowired
    SettingsService settingsService;

    @Autowired
    RoomFeeService roomFeeService;

    @Autowired
    VehicleService vehicleService;

    @Autowired
    EntityManager entityManager;

    private RoomResponse createRoom(String code) {
        return roomService.create(new RoomRequest(code, 2_500_000, null));
    }

    private TenantResponse createTenant(String name) {
        return tenantService.create(new TenantRequest(name, "0901234567", null));
    }

    private ContractResponse startContract(RoomResponse room, TenantResponse tenant, LocalDate start,
            long electricity, long water) {
        return contractService.create(
                new CreateContractRequest(room.id(), tenant.id(), start, 2_500_000L, 0, electricity, water));
    }

    private void saveReading(RoomResponse room, YearMonth period, long electricity, long water) {
        readingService.save(room.id(), period, new SaveReadingRequest(electricity, water));
    }

    /** P101 rented from 2026-12-01 (electricity 1200, water 340) with the December reading (1325, 352). */
    private RoomResponse roomWithDecemberReading() {
        RoomResponse room = createRoom("P101");
        startContract(room, createTenant("Nguyễn Văn A"), LocalDate.of(2026, 12, 1), 1200, 340);
        saveReading(room, DEC, 1325, 352);
        return room;
    }

    /** Writes pending changes and empties the persistence context so the next read really hits the database. */
    private void flushAndClear() {
        entityManager.flush();
        entityManager.clear();
    }

    @Test
    void generatesInvoiceWithSnapshot() {
        roomWithDecemberReading();

        GenerateInvoicesResponse response = invoiceService.generate(DEC);
        flushAndClear();

        assertThat(response.created()).hasSize(1);
        InvoiceSummary summary = response.created().get(0);
        assertThat(summary.roomCode()).isEqualTo("P101");
        assertThat(summary.total()).isEqualTo(3_307_500);
        InvoiceDetail detail = invoiceService.get(summary.id());
        assertThat(detail.lines()).extracting(InvoiceLineResponse::type)
                .containsExactly(LineType.RENT, LineType.ELECTRICITY, LineType.WATER, LineType.FIXED_FEE,
                        LineType.FIXED_FEE);
        assertThat(detail.lines()).extracting(InvoiceLineResponse::unitPrice)
                .containsExactly(2_500_000L, 3_500L, 20_000L, 100_000L, 30_000L);
        assertThat(detail.lines()).extracting(InvoiceLineResponse::amount)
                .containsExactly(2_500_000L, 437_500L, 240_000L, 100_000L, 30_000L);
        assertThat(detail.electricityOld()).isEqualTo(1200);
        assertThat(detail.electricityNew()).isEqualTo(1325);
        assertThat(detail.waterOld()).isEqualTo(340);
        assertThat(detail.waterNew()).isEqualTo(352);
        assertThat(detail.tenantName()).isEqualTo("NGUYỄN VĂN A");
        assertThat(detail.lines().stream().mapToLong(line -> line.amount()).sum()).isEqualTo(detail.total());
    }

    @Test
    void roomFeesAreAddedAfterSharedFees() {
        RoomResponse room = roomWithDecemberReading();
        roomFeeService.replace(room.id(), new RoomFeesRequest(List.of(
                new FixedFeeRequest("Máy lạnh", 200_000),
                new FixedFeeRequest("Chỗ để xe", 100_000))));

        InvoiceSummary summary = invoiceService.generate(DEC).created().get(0);
        flushAndClear();

        assertThat(summary.total()).isEqualTo(3_307_500 + 300_000);
        InvoiceDetail detail = invoiceService.get(summary.id());
        assertThat(detail.lines()).extracting(InvoiceLineResponse::description)
                .containsExactly("Tiền phòng", "Điện", "Nước", "Internet", "Rác, vệ sinh", "Máy lạnh", "Chỗ để xe");
        assertThat(detail.lines().subList(5, 7)).extracting(InvoiceLineResponse::type)
                .containsOnly(LineType.FIXED_FEE);
    }

    @Test
    void roomFeeChangeDoesNotAffectExistingInvoice() {
        RoomResponse room = roomWithDecemberReading();
        roomFeeService.replace(room.id(), new RoomFeesRequest(List.of(new FixedFeeRequest("Máy lạnh", 200_000))));
        InvoiceSummary summary = invoiceService.generate(DEC).created().get(0);

        roomFeeService.replace(room.id(), new RoomFeesRequest(List.of(new FixedFeeRequest("Máy lạnh", 500_000))));
        flushAndClear();

        assertThat(invoiceService.get(summary.id()).total()).isEqualTo(3_307_500 + 200_000);
    }

    @Test
    void invoiceIncludesVehicleFeesAfterRoomFees() {
        RoomResponse room = createRoom("P101");
        TenantResponse tenant = createTenant("Nguyễn Văn A");
        startContract(room, tenant, LocalDate.of(2026, 12, 1), 1200, 340);
        saveReading(room, DEC, 1325, 352);
        roomFeeService.replace(room.id(), new RoomFeesRequest(List.of(new FixedFeeRequest("Máy lạnh", 200_000))));
        vehicleService.create(tenant.id(), new VehicleRequest(VehicleType.MOTORBIKE, "59X1-123.45", 100_000, null));
        vehicleService.create(tenant.id(), new VehicleRequest(VehicleType.BICYCLE, null, 0, null));

        InvoiceSummary summary = invoiceService.generate(DEC).created().get(0);
        flushAndClear();

        assertThat(summary.total()).isEqualTo(3_307_500 + 200_000 + 100_000);
        InvoiceDetail detail = invoiceService.get(summary.id());
        assertThat(detail.lines()).extracting(InvoiceLineResponse::description)
                .containsExactly("Tiền phòng", "Điện", "Nước", "Internet", "Rác, vệ sinh", "Máy lạnh",
                        "Gửi xe máy 59X1-123.45");
        assertThat(detail.lines().get(6).type()).isEqualTo(LineType.FIXED_FEE);
        assertThat(detail.lines().get(6).amount()).isEqualTo(100_000);
        assertThat(detail.lines().stream().mapToLong(InvoiceLineResponse::amount).sum()).isEqualTo(detail.total());
    }

    @Test
    void vehicleFeeChangeDoesNotAffectExistingInvoice() {
        RoomResponse room = createRoom("P101");
        TenantResponse tenant = createTenant("Nguyễn Văn A");
        startContract(room, tenant, LocalDate.of(2026, 12, 1), 1200, 340);
        saveReading(room, DEC, 1325, 352);
        VehicleResponse bike = vehicleService.create(tenant.id(),
                new VehicleRequest(VehicleType.MOTORBIKE, "59X1-123.45", 100_000, null));
        InvoiceSummary summary = invoiceService.generate(DEC).created().get(0);

        vehicleService.update(bike.id(), new VehicleRequest(VehicleType.MOTORBIKE, "59X1-123.45", 150_000, null));
        flushAndClear();

        assertThat(invoiceService.get(summary.id()).total()).isEqualTo(3_307_500 + 100_000);
    }

    @Test
    void skipsRoomsWithReasons() {
        roomWithDecemberReading();
        createRoom("P102");
        RoomResponse p103 = createRoom("P103");
        startContract(p103, createTenant("Trần Thị B"), LocalDate.of(2026, 12, 1), 10, 5);

        GenerateInvoicesResponse response = invoiceService.generate(DEC);

        assertThat(response.created()).extracting(InvoiceSummary::roomCode).containsExactly("P101");
        assertThat(response.skipped()).containsExactly(
                new SkippedRoom("P102", "Không có hợp đồng trong tháng"),
                new SkippedRoom("P103", "Chưa nhập chỉ số tháng 12/2026"));
    }

    @Test
    void skipsRoomWithSeveralContractsInTheMonth() {
        RoomResponse room = createRoom("P101");
        ContractResponse first = startContract(room, createTenant("Nguyễn Văn A"), LocalDate.of(2026, 12, 1), 0, 0);
        contractService.end(first.id(), new EndContractRequest(LocalDate.of(2026, 12, 5)));
        startContract(room, createTenant("Trần Thị B"), LocalDate.of(2026, 12, 6), 50, 5);

        GenerateInvoicesResponse response = invoiceService.generate(DEC);

        assertThat(response.created()).isEmpty();
        assertThat(response.skipped()).containsExactly(new SkippedRoom("P101",
                "Có nhiều hợp đồng trong tháng (đổi người thuê giữa tháng) — chưa hỗ trợ"));
    }

    @Test
    void secondGenerateSkipsExisting() {
        roomWithDecemberReading();
        invoiceService.generate(DEC);

        GenerateInvoicesResponse second = invoiceService.generate(DEC);

        assertThat(second.created()).isEmpty();
        assertThat(second.skipped()).containsExactly(new SkippedRoom("P101", "Đã có hoá đơn"));
        assertThat(invoiceRepository.count()).isEqualTo(1);
    }

    @Test
    void priceChangeDoesNotAffectExistingInvoice() {
        roomWithDecemberReading();
        Long id = invoiceService.generate(DEC).created().get(0).id();
        flushAndClear();

        settingsService.update(new BillingSettingsRequest(4_000, 25_000,
                List.of(new FixedFeeRequest("Gửi xe", 50_000))));
        flushAndClear();

        InvoiceDetail detail = invoiceService.get(id);
        assertThat(detail.total()).isEqualTo(3_307_500);
        assertThat(detail.lines()).extracting(InvoiceLineResponse::type)
                .containsExactly(LineType.RENT, LineType.ELECTRICITY, LineType.WATER, LineType.FIXED_FEE,
                        LineType.FIXED_FEE);
        assertThat(detail.lines()).extracting(InvoiceLineResponse::unitPrice)
                .containsExactly(2_500_000L, 3_500L, 20_000L, 100_000L, 30_000L);
        assertThat(detail.lines()).extracting(InvoiceLineResponse::amount)
                .containsExactly(2_500_000L, 437_500L, 240_000L, 100_000L, 30_000L);
    }

    @Test
    void rentComesFromContractNotFromRoom() {
        RoomResponse room = createRoom("P101");
        contractService.create(new CreateContractRequest(room.id(), createTenant("Nguyễn Văn A").id(),
                LocalDate.of(2026, 12, 1), 2_000_000L, 0, 1200, 340));
        roomService.update(room.id(), new RoomRequest("P101", 3_000_000, null));
        saveReading(room, DEC, 1325, 352);

        Long id = invoiceService.generate(DEC).created().get(0).id();
        flushAndClear();

        InvoiceDetail detail = invoiceService.get(id);
        assertThat(detail.lines().get(0).type()).isEqualTo(LineType.RENT);
        assertThat(detail.lines().get(0).amount()).isEqualTo(2_000_000);
        assertThat(detail.total()).isEqualTo(2_807_500);
    }

    @Test
    void newTenantAfterVacancyUsesContractStartReading() {
        RoomResponse room = createRoom("P101");
        ContractResponse first = startContract(room, createTenant("Nguyễn Văn A"), LocalDate.of(2026, 10, 1), 1400, 300);
        saveReading(room, YearMonth.of(2026, 10), 1500, 310);
        contractService.end(first.id(), new EndContractRequest(LocalDate.of(2026, 10, 31)));
        startContract(room, createTenant("Trần Thị B"), LocalDate.of(2027, 1, 1), 1550, 320);
        saveReading(room, YearMonth.of(2027, 1), 1600, 325);

        InvoiceSummary summary = invoiceService.generate(YearMonth.of(2027, 1)).created().get(0);

        InvoiceDetail detail = invoiceService.get(summary.id());
        assertThat(detail.electricityOld()).isEqualTo(1550);
        assertThat(detail.tenantName()).isEqualTo("TRẦN THỊ B");
        assertThat(detail.lines().get(1).quantity()).isEqualTo(50);
    }

    @Test
    void calculatorFailureSkipsOnlyThatRoom() {
        RoomResponse bad = createRoom("P100");
        startContract(bad, createTenant("Lê Văn C"), LocalDate.of(2026, 12, 1), 1000, 100);
        // Saved directly: ReadingService would reject a reading below the contract start.
        meterReadingRepository.save(new MeterReading(roomRepository.getReferenceById(bad.id()), DEC, 900, 110));
        roomWithDecemberReading();

        GenerateInvoicesResponse response = invoiceService.generate(DEC);

        assertThat(response.skipped()).containsExactly(
                new SkippedRoom("P100", "Chỉ số điện mới (900) nhỏ hơn chỉ số cũ (1000)"));
        assertThat(response.created()).extracting(InvoiceSummary::roomCode).containsExactly("P101");
        assertThat(invoiceService.list(DEC)).extracting(InvoiceSummary::roomCode).containsExactly("P101");
    }

    @Test
    void getMissingThrowsNotFound() {
        assertThatThrownBy(() -> invoiceService.get(999L))
                .isInstanceOf(BusinessException.class)
                .hasMessage("Không tìm thấy hoá đơn");
    }

    /** A second billable room (P102) next to P101, both with a December reading. */
    private RoomResponse secondRoomWithDecemberReading() {
        RoomResponse room = createRoom("P102");
        startContract(room, createTenant("Trần Thị B"), LocalDate.of(2026, 12, 1), 500, 100);
        saveReading(room, DEC, 560, 104);
        return room;
    }

    @Test
    void generateForOneRoomOnlyBillsThatRoom() {
        RoomResponse p101 = roomWithDecemberReading();
        RoomResponse p102 = secondRoomWithDecemberReading();

        GenerateInvoicesResponse response = invoiceService.generate(DEC, p101.id());

        assertThat(response.created()).extracting(InvoiceSummary::roomCode).containsExactly("P101");
        assertThat(response.skipped()).isEmpty();
        assertThat(invoiceRepository.existsByRoomIdAndPeriod(p102.id(), DEC)).isFalse();
    }

    @Test
    void generateForOneRoomReportsWhySkipped() {
        RoomResponse p101 = roomWithDecemberReading();
        invoiceService.generate(DEC, p101.id());

        GenerateInvoicesResponse second = invoiceService.generate(DEC, p101.id());

        assertThat(second.created()).isEmpty();
        assertThat(second.skipped()).containsExactly(new SkippedRoom("P101", "Đã có hoá đơn"));
    }

    @Test
    void generateForUnknownRoomThrowsNotFound() {
        assertThatThrownBy(() -> invoiceService.generate(DEC, 999L))
                .isInstanceOf(BusinessException.class)
                .hasMessage("Không tìm thấy phòng");
    }

    @Test
    void listByRoomReturnsNewestFirstWithRoomId() {
        RoomResponse room = createRoom("P101");
        startContract(room, createTenant("Nguyễn Văn A"), LocalDate.of(2026, 10, 1), 1400, 300);
        saveReading(room, YearMonth.of(2026, 10), 1500, 310);
        saveReading(room, YearMonth.of(2026, 11), 1560, 318);
        invoiceService.generate(YearMonth.of(2026, 10), room.id());
        invoiceService.generate(YearMonth.of(2026, 11), room.id());
        roomWithOtherInvoice();
        flushAndClear();

        List<InvoiceSummary> history = invoiceService.listByRoom(room.id());

        assertThat(history).extracting(InvoiceSummary::period)
                .containsExactly(YearMonth.of(2026, 11), YearMonth.of(2026, 10));
        assertThat(history).extracting(InvoiceSummary::roomId).containsOnly(room.id());
    }

    /** An invoice for another room, which must never show up in P101's history. */
    private void roomWithOtherInvoice() {
        RoomResponse other = secondRoomWithDecemberReading();
        invoiceService.generate(DEC, other.id());
    }

    @Test
    void listByUnknownRoomThrowsNotFound() {
        assertThatThrownBy(() -> invoiceService.listByRoom(999L))
                .isInstanceOf(BusinessException.class)
                .hasMessage("Không tìm thấy phòng");
    }
}
