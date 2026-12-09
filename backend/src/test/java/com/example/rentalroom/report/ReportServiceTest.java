package com.example.rentalroom.report;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.common.ClockConfig;
import com.example.rentalroom.contract.Contract;
import com.example.rentalroom.contract.ContractRepository;
import com.example.rentalroom.expense.Expense;
import com.example.rentalroom.expense.ExpenseCategory;
import com.example.rentalroom.expense.ExpenseRepository;
import com.example.rentalroom.invoice.Invoice;
import com.example.rentalroom.invoice.InvoiceRepository;
import com.example.rentalroom.report.dto.MonthReport;
import com.example.rentalroom.report.dto.RoomReport;
import com.example.rentalroom.report.dto.YearTotals;
import com.example.rentalroom.report.dto.YearlyReportResponse;
import com.example.rentalroom.room.Room;
import com.example.rentalroom.room.RoomRepository;
import com.example.rentalroom.tenant.Tenant;
import jakarta.persistence.EntityManager;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;

/** Real H2 database (rolled back after each test): the report is built from range queries. */
@SpringBootTest
@Transactional
class ReportServiceTest {

    // "Today" is 15/06/2026 unless a test says otherwise: July..December 2026 are in the future.
    private static final Clock JUNE_2026 = Clock.fixed(
            LocalDate.of(2026, 6, 15).atStartOfDay(ClockConfig.ZONE).toInstant(), ClockConfig.ZONE);

    @Autowired
    EntityManager entityManager;

    @Autowired
    RoomRepository roomRepository;

    @Autowired
    InvoiceRepository invoiceRepository;

    @Autowired
    ExpenseRepository expenseRepository;

    @Autowired
    ContractRepository contractRepository;

    ReportService reportService;

    @BeforeEach
    void setUp() {
        reportService = serviceAt(JUNE_2026);
    }

    private ReportService serviceAt(Clock clock) {
        return new ReportService(roomRepository, invoiceRepository, expenseRepository, contractRepository, clock);
    }

    private Room room(String code) {
        Room room = new Room(code, 2_000_000, null);
        entityManager.persist(room);
        return room;
    }

    private Contract contract(Room room, LocalDate start, LocalDate end) {
        Tenant tenant = new Tenant("Người thuê " + room.getCode() + " " + start, "0901234567", null);
        entityManager.persist(tenant);
        Contract contract = new Contract(room, tenant, start, 2_000_000, 0, 0, 0, null);
        if (end != null) {
            contract.end(end);
        }
        entityManager.persist(contract);
        return contract;
    }

    private Invoice invoice(Contract contract, String period, long total, boolean paid) {
        Invoice invoice = new Invoice(contract.getRoom(), contract, YearMonth.parse(period), "A",
                0, 0, 0, 0, List.of(), total);
        if (paid) {
            invoice.markPaid();
        }
        entityManager.persist(invoice);
        return invoice;
    }

    private void expense(LocalDate date, long amount) {
        entityManager.persist(new Expense(date, ExpenseCategory.REPAIR, "Chi", amount));
    }

    private YearlyReportResponse report(int year) {
        entityManager.flush();
        entityManager.clear();
        return reportService.yearly(year);
    }

    private static MonthReport month(YearlyReportResponse report, int month) {
        return report.months().get(month - 1);
    }

    @Test
    void emptyYearHasTwelveZeroMonths() {
        YearlyReportResponse report = report(2025);

        assertThat(report.year()).isEqualTo(2025);
        assertThat(report.months()).hasSize(12);
        assertThat(report.months()).extracting(MonthReport::period)
                .containsExactly("2025-01", "2025-02", "2025-03", "2025-04", "2025-05", "2025-06",
                        "2025-07", "2025-08", "2025-09", "2025-10", "2025-11", "2025-12");
        assertThat(month(report, 3)).isEqualTo(new MonthReport("2025-03", 0, 0, 0, 0, 0, 0, 0, 0));
        assertThat(report.rooms()).isEmpty();
        assertThat(report.totals()).isEqualTo(new YearTotals(0, 0, 0, 0, 0, 0));
    }

    @Test
    void splitsPaidAndUnpaidInvoicesByBillingPeriod() {
        Room p101 = room("P101");
        Room p102 = room("P102");
        Contract c1 = contract(p101, LocalDate.of(2025, 1, 1), null);
        Contract c2 = contract(p102, LocalDate.of(2025, 1, 1), null);
        invoice(c1, "2026-03", 3_000_000, true);
        invoice(c2, "2026-03", 2_500_000, false);
        invoice(c1, "2026-04", 3_100_000, false);
        invoice(c1, "2025-12", 9_999_999, true); // other year
        invoice(c1, "2027-01", 9_999_999, true); // other year

        YearlyReportResponse report = report(2026);

        MonthReport march = month(report, 3);
        assertThat(march.invoicedTotal()).isEqualTo(5_500_000);
        assertThat(march.paidTotal()).isEqualTo(3_000_000);
        assertThat(march.unpaidTotal()).isEqualTo(2_500_000);
        assertThat(march.profit()).isEqualTo(3_000_000);
        MonthReport april = month(report, 4);
        assertThat(april.invoicedTotal()).isEqualTo(3_100_000);
        assertThat(april.paidTotal()).isZero();
        assertThat(april.unpaidTotal()).isEqualTo(3_100_000);
        assertThat(month(report, 1).invoicedTotal()).isZero();

        assertThat(report.rooms()).containsExactly(
                new RoomReport(p101.getId(), "P101", 6_100_000, 3_000_000, 3_100_000, 2),
                new RoomReport(p102.getId(), "P102", 2_500_000, 0, 2_500_000, 1));
        assertThat(report.totals().invoicedTotal()).isEqualTo(8_600_000);
        assertThat(report.totals().paidTotal()).isEqualTo(3_000_000);
        assertThat(report.totals().unpaidTotal()).isEqualTo(5_600_000);
    }

    @Test
    void expensesCountInTheMonthOfTheirDateAndReduceProfit() {
        Room p101 = room("P101");
        Contract c1 = contract(p101, LocalDate.of(2025, 1, 1), null);
        invoice(c1, "2026-02", 3_000_000, true);
        expense(LocalDate.of(2026, 1, 31), 100_000);
        expense(LocalDate.of(2026, 2, 1), 200_000);
        expense(LocalDate.of(2026, 2, 28), 300_000);
        expense(LocalDate.of(2026, 3, 1), 400_000);
        expense(LocalDate.of(2025, 12, 31), 999_000); // other year
        expense(LocalDate.of(2027, 1, 1), 999_000); // other year

        YearlyReportResponse report = report(2026);

        assertThat(month(report, 1).expenseTotal()).isEqualTo(100_000);
        assertThat(month(report, 1).profit()).isEqualTo(-100_000);
        assertThat(month(report, 2).expenseTotal()).isEqualTo(500_000);
        assertThat(month(report, 2).profit()).isEqualTo(2_500_000);
        assertThat(month(report, 3).expenseTotal()).isEqualTo(400_000);
        assertThat(report.totals().expenseTotal()).isEqualTo(1_000_000);
        assertThat(report.totals().profit()).isEqualTo(2_000_000);
    }

    @Test
    void occupancyCountsRoomsWithAContractOverlappingAnyDayOfTheMonth() {
        Room p101 = room("P101");
        Room p102 = room("P102");
        Room p103 = room("P103");
        room("P104"); // never rented
        // Starts mid-February: occupied from February
        contract(p101, LocalDate.of(2026, 2, 20), null);
        // Ended mid-March: occupied January..March (ended contracts still count)
        contract(p102, LocalDate.of(2025, 6, 1), LocalDate.of(2026, 3, 10));
        // Two short contracts of the same room in April: counted once
        contract(p103, LocalDate.of(2026, 4, 1), LocalDate.of(2026, 4, 10));
        contract(p103, LocalDate.of(2026, 4, 20), LocalDate.of(2026, 4, 30));

        YearlyReportResponse report = report(2026);

        assertThat(report.months()).extracting(MonthReport::occupiedRooms)
                .containsExactly(1, 2, 2, 2, 1, 1, 0, 0, 0, 0, 0, 0);
        assertThat(report.months()).extracting(MonthReport::totalRooms).containsOnly(4);
        assertThat(month(report, 2).occupancyPercent()).isEqualTo(50);
        assertThat(month(report, 5).occupancyPercent()).isEqualTo(25);
        // Future months (after June 2026) have no occupancy yet (null, not 0%) even though P101's contract is ongoing
        assertThat(report.months().subList(6, 12)).extracting(MonthReport::occupancyPercent).containsOnlyNulls();
        // January..June: 1+2+2+2+1+1 = 9 of 6 × 4 room-months → 37.5% → 38
        assertThat(report.totals().averageOccupancyPercent()).isEqualTo(38);
    }

    @Test
    void contractEndingOnTheFirstDayOfAMonthOccupiesThatMonth() {
        Room p101 = room("P101");
        contract(p101, LocalDate.of(2025, 1, 1), LocalDate.of(2025, 3, 1));
        Room p102 = room("P102");
        contract(p102, LocalDate.of(2025, 5, 31), null);

        YearlyReportResponse report = report(2025);

        assertThat(report.months()).extracting(MonthReport::occupiedRooms)
                .containsExactly(1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1);
        assertThat(month(report, 3).occupancyPercent()).isEqualTo(50);
    }

    @Test
    void pastYearAveragesAllTwelveMonths() {
        Room p101 = room("P101");
        room("P102");
        contract(p101, LocalDate.of(2025, 1, 1), LocalDate.of(2025, 6, 30));

        YearlyReportResponse report = report(2025);

        // 6 months at 50%, 6 at 0% → 25%
        assertThat(report.totals().averageOccupancyPercent()).isEqualTo(25);
    }

    @Test
    void futureYearHasNoOccupancy() {
        Room p101 = room("P101");
        contract(p101, LocalDate.of(2025, 1, 1), null);

        YearlyReportResponse report = report(2027);

        assertThat(report.months()).extracting(MonthReport::occupiedRooms).containsOnly(0);
        assertThat(report.months()).extracting(MonthReport::occupancyPercent).containsOnlyNulls();
        assertThat(report.totals().averageOccupancyPercent()).isZero();
        assertThat(report.rooms()).containsExactly(new RoomReport(p101.getId(), "P101", 0, 0, 0, 0));
    }

    @Test
    void contractStartingLaterThisMonthDoesNotOccupyTheCurrentMonthYet() {
        Room p101 = room("P101");
        Room p102 = room("P102");
        contract(p101, LocalDate.of(2026, 6, 20), null); // after "today" (15/06/2026)
        contract(p102, LocalDate.of(2026, 6, 15), null); // starts today: counts

        YearlyReportResponse report = report(2026);

        assertThat(month(report, 6).occupiedRooms()).isEqualTo(1);
        assertThat(month(report, 6).occupancyPercent()).isEqualTo(50);
        assertThat(month(report, 5).occupiedRooms()).isZero();
    }

    @Test
    void rejectsYearsOutsideTheSupportedRange() {        for (int year : new int[] {1999, 2101}) {
            assertThatThrownBy(() -> reportService.yearly(year))
                    .isInstanceOfSatisfying(BusinessException.class, e -> {
                        assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                        assertThat(e.getMessage()).isEqualTo("Năm phải từ 2000 đến 2100");
                    });
        }
        assertThat(reportService.yearly(2000).months()).hasSize(12);
        assertThat(reportService.yearly(2100).months()).hasSize(12);
    }
}
