package com.example.rentalroom.invoice;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.rentalroom.contract.ContractRepository;
import com.example.rentalroom.contract.ContractService;
import com.example.rentalroom.contract.dto.CreateContractRequest;
import com.example.rentalroom.invoice.dto.GenerateInvoicesResponse;
import com.example.rentalroom.invoice.dto.InvoiceSummary;
import com.example.rentalroom.invoice.dto.SkippedRoom;
import com.example.rentalroom.reading.MeterReading;
import com.example.rentalroom.reading.MeterReadingRepository;
import com.example.rentalroom.reading.ReadingService;
import com.example.rentalroom.reading.dto.SaveReadingRequest;
import com.example.rentalroom.room.RoomRepository;
import com.example.rentalroom.room.RoomService;
import com.example.rentalroom.room.dto.RoomRequest;
import com.example.rentalroom.room.dto.RoomResponse;
import com.example.rentalroom.tenant.TenantRepository;
import com.example.rentalroom.tenant.TenantService;
import com.example.rentalroom.tenant.dto.TenantRequest;
import java.time.LocalDate;
import java.time.YearMonth;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

/**
 * Deliberately NOT @Transactional: generate() owns a real transaction that really commits, so a
 * rollback-only mistake (UnexpectedRollbackException) would show up here. Committed rows are
 * deleted in @AfterEach so other tests sharing the in-memory database are unaffected.
 */
@SpringBootTest
class InvoiceGenerationCommitTest {

    private static final YearMonth DEC = YearMonth.of(2026, 12);

    @Autowired
    InvoiceService invoiceService;

    @Autowired
    InvoiceRepository invoiceRepository;

    @Autowired
    MeterReadingRepository meterReadingRepository;

    @Autowired
    ContractRepository contractRepository;

    @Autowired
    RoomRepository roomRepository;

    @Autowired
    TenantRepository tenantRepository;

    @Autowired
    RoomService roomService;

    @Autowired
    TenantService tenantService;

    @Autowired
    ContractService contractService;

    @Autowired
    ReadingService readingService;

    @AfterEach
    void cleanUp() {
        // Foreign-key safe order: invoices, readings, contracts, then rooms and tenants.
        invoiceRepository.deleteAll();
        meterReadingRepository.deleteAll();
        contractRepository.deleteAll();
        roomRepository.deleteAll();
        tenantRepository.deleteAll();
    }

    private RoomResponse rentRoom(String code, String tenantName, long electricity, long water) {
        RoomResponse room = roomService.create(new RoomRequest(code, 2_500_000, null));
        Long tenantId = tenantService.create(new TenantRequest(tenantName, "0901234567", null)).id();
        contractService.create(new CreateContractRequest(room.id(), tenantId, LocalDate.of(2026, 12, 1), null, 0,
                electricity, water));
        return room;
    }

    @Test
    void commitsGoodRoomAndSkipsCalculatorFailureWithoutRollbackOnly() {
        RoomResponse bad = rentRoom("P100", "Lê Văn C", 1000, 100);
        // Saved directly: ReadingService would reject a reading below the contract start.
        meterReadingRepository.save(new MeterReading(roomRepository.getReferenceById(bad.id()), DEC, 900, 110));
        RoomResponse good = rentRoom("P101", "Nguyễn Văn A", 1200, 340);
        readingService.save(good.id(), DEC, new SaveReadingRequest(1325, 352));

        GenerateInvoicesResponse response = invoiceService.generate(DEC);

        assertThat(response.skipped()).containsExactly(
                new SkippedRoom("P100", "Chỉ số điện mới (900) nhỏ hơn chỉ số cũ (1000)"));
        assertThat(response.created()).extracting(InvoiceSummary::roomCode).containsExactly("P101");
        // Fresh read after the commit.
        assertThat(invoiceService.list(DEC)).singleElement().satisfies(invoice -> {
            assertThat(invoice.roomCode()).isEqualTo("P101");
            assertThat(invoice.total()).isEqualTo(3_307_500);
        });
    }
}
