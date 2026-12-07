package com.example.rentalroom.room.dto;

import com.example.rentalroom.common.Limits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

public record RoomRequest(
        @NotBlank(message = "Mã phòng không được trống")
        @Size(max = 20, message = "Mã phòng tối đa 20 ký tự")
        @Pattern(regexp = "^\\s*[\\p{L}\\p{N}_-]+\\s*$", message = "Mã phòng chỉ gồm chữ, số, '-' và '_'")
        String code,
        @PositiveOrZero(message = "Tiền phòng không được âm")
        @Max(value = Limits.MAX_MONEY, message = "Tiền phòng vượt quá giới hạn")
        long monthlyRent,
        @Size(max = 200, message = "Ghi chú tối đa 200 ký tự") String note) {
}
