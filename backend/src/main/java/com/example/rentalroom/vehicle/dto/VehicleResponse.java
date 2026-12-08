package com.example.rentalroom.vehicle.dto;

import com.example.rentalroom.vehicle.VehicleType;

public record VehicleResponse(Long id, Long tenantId, VehicleType type, String plate, long monthlyFee, String note) {
}
