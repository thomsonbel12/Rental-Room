package com.example.rentalroom.amenity.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AmenityRequest(
        @NotBlank(message = "Tên nội thất không được trống")
        @Size(max = 50, message = "Tên nội thất tối đa 50 ký tự")
        String name) {
}
