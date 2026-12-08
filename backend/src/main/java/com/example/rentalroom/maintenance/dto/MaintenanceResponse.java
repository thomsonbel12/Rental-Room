package com.example.rentalroom.maintenance.dto;

import com.example.rentalroom.maintenance.MaintenanceStatus;
import java.time.LocalDate;

/** roomId / roomCode null = common area; cost and expenseId only for a DONE request with a cost. */
public record MaintenanceResponse(
        Long id,
        Long roomId,
        String roomCode,
        String title,
        String description,
        MaintenanceStatus status,
        LocalDate reportedDate,
        LocalDate resolvedDate,
        Long cost,
        Long expenseId) {
}
