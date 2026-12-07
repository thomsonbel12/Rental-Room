package com.example.rentalroom.billing;

import java.util.List;

/** Invoice lines and their total. total is always the sum of the line amounts. */
public record BillingResult(List<BillLine> lines, long total) {
}
