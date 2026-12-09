package com.example.rentalroom.report;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.contract.ContractRepository;
import com.example.rentalroom.contract.ContractSpan;
import com.example.rentalroom.expense.Expense;
import com.example.rentalroom.expense.ExpenseRepository;
import com.example.rentalroom.invoice.InvoicePeriodTotal;
import com.example.rentalroom.invoice.InvoiceRepository;
import com.example.rentalroom.invoice.InvoiceStatus;
import com.example.rentalroom.report.dto.MonthReport;
import com.example.rentalroom.report.dto.RoomReport;
import com.example.rentalroom.report.dto.YearTotals;
import com.example.rentalroom.report.dto.YearlyReportResponse;
import com.example.rentalroom.room.Room;
import com.example.rentalroom.room.RoomRepository;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Yearly report: money and occupancy per month, invoices per room.
 * Four queries per call (rooms, invoices, expenses, contracts), then plain Java sums — no query per room or month.
 * Profit = paid invoices of the billing month − expenses dated in that month (same basis as the dashboard).
 */
@Service
@Transactional(readOnly = true)
public class ReportService {

    static final int MIN_YEAR = 2000;
    static final int MAX_YEAR = 2100;

    private final RoomRepository roomRepository;
    private final InvoiceRepository invoiceRepository;
    private final ExpenseRepository expenseRepository;
    private final ContractRepository contractRepository;
    private final Clock clock;

    public ReportService(RoomRepository roomRepository, InvoiceRepository invoiceRepository,
            ExpenseRepository expenseRepository, ContractRepository contractRepository, Clock clock) {
        this.roomRepository = roomRepository;
        this.invoiceRepository = invoiceRepository;
        this.expenseRepository = expenseRepository;
        this.contractRepository = contractRepository;
        this.clock = clock;
    }

    public YearlyReportResponse yearly(int year) {
        if (year < MIN_YEAR || year > MAX_YEAR) {
            throw BusinessException.badRequest("Năm phải từ " + MIN_YEAR + " đến " + MAX_YEAR);
        }
        LocalDate firstDay = LocalDate.of(year, 1, 1);
        LocalDate lastDay = LocalDate.of(year, 12, 31);

        List<Room> rooms = roomRepository.findAllByOrderByCodeAsc();
        List<InvoicePeriodTotal> invoices = invoiceRepository.findTotalsBetween(
                YearMonth.of(year, 1), YearMonth.of(year, 12));
        List<Expense> expenses = expenseRepository.findAllByDateBetweenOrderByDateAscIdAsc(firstDay, lastDay);
        List<ContractSpan> contracts = contractRepository.findSpansOverlapping(firstDay, lastDay);

        Set<Long> roomIds = new HashSet<>();
        rooms.forEach(room -> roomIds.add(room.getId()));
        int totalRooms = rooms.size();
        LocalDate today = LocalDate.now(clock);
        YearMonth thisMonth = YearMonth.from(today);

        List<MonthReport> months = new ArrayList<>();
        int occupiedRoomMonths = 0;
        int elapsedMonths = 0;
        for (int m = 1; m <= 12; m++) {
            YearMonth period = YearMonth.of(year, m);
            long invoiced = 0;
            long paid = 0;
            for (InvoicePeriodTotal invoice : invoices) {
                if (invoice.period().equals(period)) {
                    invoiced += invoice.total();
                    if (invoice.status() == InvoiceStatus.PAID) {
                        paid += invoice.total();
                    }
                }
            }
            long spent = 0;
            for (Expense expense : expenses) {
                if (YearMonth.from(expense.getDate()).equals(period)) {
                    spent += expense.getAmount();
                }
            }
            // A month after this one has not happened: its occupancy is unknown (null), not 0%.
            int occupied = 0;
            Integer occupancyPercent = null;
            if (!period.isAfter(thisMonth)) {
                // Days after today do not count yet: a contract starting later this month does not fill it.
                LocalDate countUntil = period.equals(thisMonth) ? today : period.atEndOfMonth();
                occupied = occupiedRooms(contracts, roomIds, period.atDay(1), countUntil);
                occupancyPercent = percent(occupied, totalRooms);
                occupiedRoomMonths += occupied;
                elapsedMonths++;
            }
            months.add(new MonthReport(period.toString(), invoiced, paid, invoiced - paid, spent, paid - spent,
                    occupied, totalRooms, occupancyPercent));
        }

        List<RoomReport> roomReports = new ArrayList<>();
        for (Room room : rooms) {
            long invoiced = 0;
            long paid = 0;
            int count = 0;
            for (InvoicePeriodTotal invoice : invoices) {
                if (invoice.roomId().equals(room.getId())) {
                    invoiced += invoice.total();
                    if (invoice.status() == InvoiceStatus.PAID) {
                        paid += invoice.total();
                    }
                    count++; // one invoice per room and month, so invoices = months invoiced
                }
            }
            roomReports.add(new RoomReport(room.getId(), room.getCode(), invoiced, paid, invoiced - paid, count));
        }

        long invoicedTotal = months.stream().mapToLong(MonthReport::invoicedTotal).sum();
        long paidTotal = months.stream().mapToLong(MonthReport::paidTotal).sum();
        long expenseTotal = months.stream().mapToLong(MonthReport::expenseTotal).sum();
        YearTotals totals = new YearTotals(invoicedTotal, paidTotal, invoicedTotal - paidTotal, expenseTotal,
                paidTotal - expenseTotal, percent(occupiedRoomMonths, elapsedMonths * totalRooms));
        return new YearlyReportResponse(year, months, roomReports, totals);
    }

    /** Current rooms with a contract covering at least one day of [first, last] (each room counted once). */
    private static int occupiedRooms(List<ContractSpan> contracts, Set<Long> roomIds, LocalDate first, LocalDate last) {
        Set<Long> occupied = new HashSet<>();
        for (ContractSpan contract : contracts) {
            if (roomIds.contains(contract.roomId()) && contract.overlaps(first, last)) {
                occupied.add(contract.roomId());
            }
        }
        return occupied.size();
    }

    /** Whole percent, rounded half up; 0 when there is nothing to divide by. */
    private static int percent(int part, int whole) {
        return whole == 0 ? 0 : (int) Math.round(part * 100.0 / whole);
    }
}
