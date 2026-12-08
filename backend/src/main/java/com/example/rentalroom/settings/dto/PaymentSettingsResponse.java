package com.example.rentalroom.settings.dto;

/** Bank transfer info; a field is null when the landlord has not set it. */
public record PaymentSettingsResponse(String bankName, String bankAccountNumber, String bankAccountHolder) {
}
