package com.example.rentalroom.contract.dto;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

/** Who received the deposit back, and when. */
public record DepositRefundRequest(
        @NotNull(message = "Chưa chọn người nhận cọc") Long tenantId,
        @NotNull(message = "Chưa nhập ngày trả cọc") LocalDate date) {
}
