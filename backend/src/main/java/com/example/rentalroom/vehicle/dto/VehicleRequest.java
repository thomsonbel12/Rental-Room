package com.example.rentalroom.vehicle.dto;

import com.example.rentalroom.common.Limits;
import com.example.rentalroom.vehicle.VehicleType;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

public record VehicleRequest(
        @NotNull(message = "Chưa chọn loại xe")
        VehicleType type,

        @Size(max = 20, message = "Biển số xe tối đa 20 ký tự")
        @Pattern(regexp = "^[\\p{L}\\p{N} .-]*$",
                message = "Biển số xe chỉ gồm chữ, số, khoảng trắng, dấu chấm và gạch ngang")
        String plate,

        @PositiveOrZero(message = "Phí gửi xe không được âm")
        @Max(value = Limits.MAX_MONEY, message = "Phí gửi xe vượt quá giới hạn")
        long monthlyFee,

        @Size(max = 100, message = "Ghi chú tối đa 100 ký tự")
        String note) {
}
