package com.example.rentalroom.amenity.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

/** The whole furniture list of one room; it replaces the previous list. */
public record RoomAmenitiesRequest(
        @NotNull(message = "Thiếu danh sách nội thất")
        @Size(max = 50, message = "Tối đa 50 món nội thất mỗi phòng")
        List<@Valid RoomAmenityItem> items) {
}
