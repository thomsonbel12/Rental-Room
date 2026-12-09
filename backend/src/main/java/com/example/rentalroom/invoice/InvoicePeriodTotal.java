package com.example.rentalroom.invoice;

import java.time.YearMonth;

/** Just enough of an invoice to add up totals (reports), without loading lines or the room. */
public record InvoicePeriodTotal(Long roomId, YearMonth period, long total, InvoiceStatus status) {
}