package com.example.rentalroom.tenant.dto;

import java.time.LocalDate;

public record TenantResponse(Long id, String fullName, String phone, String idNumber, String hometown,
        String licensePlate, LocalDate temporaryResidenceUntil) {
}
