package com.example.rentalroom.settings.dto;

import com.example.rentalroom.common.Limits;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.util.List;

public record BillingSettingsRequest(
        @PositiveOrZero(message = "Đơn giá điện không được âm")
        @Max(value = Limits.MAX_MONEY, message = "Đơn giá điện vượt quá giới hạn")
        long electricityPrice,

        @PositiveOrZero(message = "Đơn giá nước không được âm")
        @Max(value = Limits.MAX_MONEY, message = "Đơn giá nước vượt quá giới hạn")
        long waterPrice,

        @NotNull(message = "Thiếu danh sách phí cố định")
        @Size(max = 10, message = "Tối đa 10 khoản phí cố định")
        List<@Valid FixedFeeRequest> fixedFees) {
}
