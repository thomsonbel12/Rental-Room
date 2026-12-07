package com.example.rentalroom.invoice;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.contract.ContractService;
import com.example.rentalroom.contract.dto.CreateContractRequest;
import com.example.rentalroom.invoice.dto.InvoiceDetail;
import com.example.rentalroom.reading.ReadingService;
import com.example.rentalroom.reading.dto.SaveReadingRequest;
import com.example.rentalroom.room.RoomService;
import com.example.rentalroom.room.dto.RoomRequest;
import com.example.rentalroom.room.dto.RoomResponse;
import com.example.rentalroom.tenant.TenantService;
import com.example.rentalroom.tenant.dto.TenantRequest;
import jakarta.persistence.EntityManager;
import java.time.LocalDate;
import java.time.YearMonth;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;

/** Real services and database (rolled back after each test): paying and deleting invoices. */
@SpringBootTest
@Transactional
class InvoiceLifecycleTest {

    private static final YearMonth DEC = YearMonth.of(2026, 12);

    @Autowired
    InvoiceService invoiceService;

    @Autowired
    InvoiceRepository invoiceRepository;

    @Autowired
    RoomService roomService;

    @Autowired
    TenantService tenantService;

    @Autowired
    ContractService contractService;

    @Autowired
    ReadingService readingService;

    @Autowired
    EntityManager entityManager;

    RoomResponse room;
    Long invoiceId;

    @BeforeEach
    void setUp() {
        room = roomService.create(new RoomRequest("P101", 2_500_000, null));
        Long tenantId = tenantService.create(new TenantRequest("Nguyễn Văn A", "0901234567", null)).id();
        contractService.create(
                new CreateContractRequest(room.id(), tenantId, LocalDate.of(2026, 12, 1), 2_500_000L, 0, 1200, 340));
        readingService.save(room.id(), DEC, new SaveReadingRequest(1325, 352));
        invoiceId = invoiceService.generate(DEC).created().get(0).id();
    }

    private void flushAndClear() {
        entityManager.flush();
        entityManager.clear();
    }

    @Test
    void markPaidSetsStatusAndTime() {
        InvoiceDetail paid = invoiceService.markPaid(invoiceId);
        flushAndClear();

        assertThat(paid.status()).isEqualTo(InvoiceStatus.PAID);
        assertThat(paid.paidAt()).isNotNull();
        InvoiceDetail stored = invoiceService.get(invoiceId);
        assertThat(stored.status()).isEqualTo(InvoiceStatus.PAID);
        assertThat(stored.paidAt()).isNotNull();
    }

    @Test
    void markPaidTwiceReturns409() {
        invoiceService.markPaid(invoiceId);

        assertThatThrownBy(() -> invoiceService.markPaid(invoiceId))
                .isInstanceOfSatisfying(BusinessException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(e.getMessage()).isEqualTo("Hoá đơn đã được thanh toán");
                });
    }

    @Test
    void markPaidMissingInvoiceReturns404() {
        assertThatThrownBy(() -> invoiceService.markPaid(9999L))
                .isInstanceOfSatisfying(BusinessException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.NOT_FOUND);
                    assertThat(e.getMessage()).isEqualTo("Không tìm thấy hoá đơn");
                });
    }

    @Test
    void cannotDeletePaidInvoice() {
        invoiceService.markPaid(invoiceId);

        assertThatThrownBy(() -> invoiceService.delete(invoiceId))
                .isInstanceOfSatisfying(BusinessException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(e.getMessage()).isEqualTo("Hoá đơn đã thanh toán, không thể xoá");
                });
        assertThat(invoiceRepository.existsById(invoiceId)).isTrue();
    }

    @Test
    void deleteMissingInvoiceReturns404() {
        assertThatThrownBy(() -> invoiceService.delete(9999L))
                .isInstanceOfSatisfying(BusinessException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.NOT_FOUND);
                    assertThat(e.getMessage()).isEqualTo("Không tìm thấy hoá đơn");
                });
    }

    @Test
    void deleteUnpaidThenRegenerate() {
        invoiceService.delete(invoiceId);
        flushAndClear();

        assertThat(invoiceRepository.existsById(invoiceId)).isFalse();
        assertThat(invoiceService.generate(DEC).created()).hasSize(1);
        flushAndClear();
        assertThat(invoiceService.list(DEC)).hasSize(1);
    }

    @Test
    void deleteRemovesInvoiceLines() {
        invoiceService.delete(invoiceId);
        flushAndClear();

        Number remaining = (Number) entityManager
                .createNativeQuery("select count(*) from invoice_line where invoice_id = ?1")
                .setParameter(1, invoiceId)
                .getSingleResult();
        assertThat(remaining.longValue()).isZero();
    }
}
