package com.example.rentalroom.resident.dto;

import com.example.rentalroom.contract.MemberRole;
import java.time.LocalDate;

/** A person living here now (current member of an ACTIVE contract), with their room and stay. */
public record ResidentResponse(
        Long tenantId,
        String fullName,
        String phone,
        Long roomId,
        String roomCode,
        Long contractId,
        MemberRole role,
        LocalDate moveInDate,
        LocalDate temporaryResidenceUntil,
        int vehicleCount) {
}
