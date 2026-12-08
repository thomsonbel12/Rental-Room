package com.example.rentalroom.contract.dto;

/** A person living in the room besides the tenant named on the contract. */
public record OccupantResponse(Long id, String fullName) {
}
