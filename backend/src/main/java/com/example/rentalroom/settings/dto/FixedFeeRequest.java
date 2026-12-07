package com.example.rentalroom.settings.dto;

import com.example.rentalroom.common.Limits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

public record FixedFeeRequest(
        @NotBlank(message = "Tên phí không được trống")
        @Size(max = 50, message = "Tên phí tối đa 50 ký tự")
        String name,

        @PositiveOrZero(message = "Số tiền phí không được âm")
        @Max(value = Limits.MAX_MONEY, message = "Số tiền phí vượt quá giới hạn")
        long amount) {
}
