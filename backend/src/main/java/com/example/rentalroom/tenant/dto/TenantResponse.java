package com.example.rentalroom.tenant.dto;

import java.time.LocalDate;

/** vehicleCount: how many vehicles the tenant has (managed under /api/tenants/{id}/vehicles). */
public record TenantResponse(Long id, String fullName, String phone, String idNumber, String hometown,
        LocalDate temporaryResidenceUntil, int vehicleCount) {
}
