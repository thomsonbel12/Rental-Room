package com.example.rentalroom.invoice.dto;

import jakarta.validation.constraints.NotNull;
import java.time.YearMonth;

/** roomId is optional: null bills every room of the period, a value bills only that room. */
public record GenerateInvoicesRequest(@NotNull(message = "Chưa chọn tháng") YearMonth period, Long roomId) {
}
