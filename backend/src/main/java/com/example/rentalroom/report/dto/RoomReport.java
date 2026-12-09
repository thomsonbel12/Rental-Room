package com.example.rentalroom.report.dto;

/** One room's invoices over the year. Money in VND. */
public record RoomReport(
        Long roomId,
        String roomCode,
        long invoicedTotal,
        long paidTotal,
        long unpaidTotal,
        int monthsInvoiced) {
}