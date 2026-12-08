package com.example.rentalroom.amenity.dto;

import com.example.rentalroom.amenity.AmenityCondition;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** One row of a room's furniture list as sent by the room detail page. */
public record RoomAmenityItem(
        @NotNull(message = "Chưa chọn nội thất")
        Long amenityId,

        @Min(value = 1, message = "Số lượng phải từ 1 đến 99")
        @Max(value = 99, message = "Số lượng phải từ 1 đến 99")
        int quantity,

        @NotNull(message = "Thiếu tình trạng nội thất")
        AmenityCondition condition,

        @Size(max = 200, message = "Ghi chú tối đa 200 ký tự")
        String note) {
}
