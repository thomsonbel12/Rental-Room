package com.example.rentalroom.maintenance.dto;

import com.example.rentalroom.maintenance.MaintenanceStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

/**
 * Edit a request. status must be OPEN or IN_PROGRESS for an unfinished request;
 * it is ignored for a DONE one (reopen / complete change that).
 */
public record UpdateMaintenanceRequest(
        Long roomId,

        @NotBlank(message = "Chưa nhập việc cần sửa")
        @Size(max = 120, message = "Việc cần sửa tối đa 120 ký tự")
        String title,

        @Size(max = 500, message = "Mô tả tối đa 500 ký tự")
        String description,

        @NotNull(message = "Chưa nhập ngày báo")
        LocalDate reportedDate,

        MaintenanceStatus status) {
}
