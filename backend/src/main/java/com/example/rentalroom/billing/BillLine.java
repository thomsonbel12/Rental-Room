package com.example.rentalroom.billing;

/** One line of an invoice. Money values are VND. */
public record BillLine(LineType type, String description, long quantity, long unitPrice, long amount) {
}
