package com.example.rentalroom.amenity.dto;

import com.example.rentalroom.amenity.AmenityCondition;

public record RoomAmenityResponse(Long amenityId, String name, int quantity, AmenityCondition condition,
        String note) {
}
