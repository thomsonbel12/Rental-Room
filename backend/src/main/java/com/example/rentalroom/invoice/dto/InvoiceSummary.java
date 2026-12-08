package com.example.rentalroom.invoice.dto;

import com.example.rentalroom.invoice.InvoiceStatus;
import java.time.YearMonth;

/** roomId lets the frontend open the room detail page from an invoice row. */
public record InvoiceSummary(Long id, Long roomId, String roomCode, String tenantName, YearMonth period, long total,
        InvoiceStatus status) {
}
