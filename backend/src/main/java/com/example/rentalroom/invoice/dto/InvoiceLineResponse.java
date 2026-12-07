package com.example.rentalroom.invoice.dto;

import com.example.rentalroom.billing.LineType;

public record InvoiceLineResponse(LineType type, String description, long quantity, long unitPrice, long amount) {
}
