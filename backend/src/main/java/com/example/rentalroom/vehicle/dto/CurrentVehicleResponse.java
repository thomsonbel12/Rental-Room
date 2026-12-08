package com.example.rentalroom.vehicle.dto;

import com.example.rentalroom.vehicle.VehicleType;

/** A vehicle of someone living here now, with its owner and the room they live in. */
public record CurrentVehicleResponse(
        Long id,
        VehicleType type,
        String plate,
        long monthlyFee,
        String note,
        Long tenantId,
        String ownerName,
        Long roomId,
        String roomCode) {
}
