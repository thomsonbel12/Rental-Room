package com.example.rentalroom.invoice.dto;

import java.util.List;

/** created: new invoices; skipped: rooms that got no invoice, each with the reason. */
public record GenerateInvoicesResponse(List<InvoiceSummary> created, List<SkippedRoom> skipped) {
}
