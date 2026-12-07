package com.example.rentalroom.invoice.dto;

import com.example.rentalroom.invoice.InvoiceStatus;
import java.time.YearMonth;

public record InvoiceSummary(Long id, String roomCode, String tenantName, YearMonth period, long total,
        InvoiceStatus status) {
}
