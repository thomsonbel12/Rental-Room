package com.example.rentalroom.report.dto;

/** Sums of the twelve months. Money in VND. */
public record YearTotals(
        long invoicedTotal,
        long paidTotal,
        long unpaidTotal,
        long expenseTotal,
        long profit,
        int averageOccupancyPercent) {
}