package com.example.rentalroom.contract.dto;

import com.example.rentalroom.contract.ContractStatus;
import java.time.LocalDate;

public record ContractResponse(
        Long id,
        Long roomId,
        String roomCode,
        Long tenantId,
        String tenantName,
        LocalDate startDate,
        LocalDate endDate,
        long monthlyRent,
        long deposit,
        long startElectricity,
        long startWater,
        ContractStatus status,
        LocalDate expectedEndDate) {
}
