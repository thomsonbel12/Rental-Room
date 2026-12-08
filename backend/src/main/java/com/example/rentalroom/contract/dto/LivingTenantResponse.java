package com.example.rentalroom.contract.dto;

/** A person currently living under an ACTIVE contract, and the room they live in. */
public record LivingTenantResponse(Long tenantId, String roomCode) {
}
