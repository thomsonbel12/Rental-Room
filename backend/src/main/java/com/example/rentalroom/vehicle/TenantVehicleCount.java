package com.example.rentalroom.vehicle;

/** How many vehicles a tenant has (one row of a grouped count). */
public record TenantVehicleCount(Long tenantId, long count) {
}
