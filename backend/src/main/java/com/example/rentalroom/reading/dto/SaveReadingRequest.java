package com.example.rentalroom.reading.dto;

import com.example.rentalroom.common.Limits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.PositiveOrZero;

public record SaveReadingRequest(
        @PositiveOrZero(message = "Chỉ số điện không được âm")
        @Max(value = Limits.MAX_READING, message = "Chỉ số điện vượt quá giới hạn")
        long electricity,

        @PositiveOrZero(message = "Chỉ số nước không được âm")
        @Max(value = Limits.MAX_READING, message = "Chỉ số nước vượt quá giới hạn")
        long water) {
}
