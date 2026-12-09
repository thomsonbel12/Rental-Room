package com.example.rentalroom.report.dto;

/** One month of the yearly report. Money in VND; period is "YYYY-MM". */
public record MonthReport(
        String period,
        long invoicedTotal,
        long paidTotal,
        long unpaidTotal,
        long expenseTotal,
        long profit,
        int occupiedRooms,
        int totalRooms,
        int occupancyPercent) {
}