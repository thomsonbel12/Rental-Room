package com.example.rentalroom.invoice.dto;

import jakarta.validation.constraints.NotNull;
import java.time.YearMonth;

public record GenerateInvoicesRequest(@NotNull(message = "Chưa chọn tháng") YearMonth period) {
}
