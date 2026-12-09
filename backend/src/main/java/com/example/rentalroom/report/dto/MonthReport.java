package com.example.rentalroom.report.dto;

/**
 * One month of the yearly report. Money in VND; period is "YYYY-MM".
 * occupancyPercent is null for a month that has not started yet (after the current month): unknown, not 0%.
 */
public record MonthReport(
        String period,
        long invoicedTotal,
        long paidTotal,
        long unpaidTotal,
        long expenseTotal,
        long profit,
        int occupiedRooms,
        int totalRooms,
        Integer occupancyPercent) {
}