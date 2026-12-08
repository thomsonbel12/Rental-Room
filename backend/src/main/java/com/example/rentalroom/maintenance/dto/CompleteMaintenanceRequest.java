package com.example.rentalroom.maintenance.dto;

import com.example.rentalroom.common.Limits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.time.LocalDate;

/** Mark a request done; a cost (VND) creates a REPAIR expense on resolvedDate. */
public record CompleteMaintenanceRequest(
        @NotNull(message = "Chưa nhập ngày sửa xong")
        LocalDate resolvedDate,

        @Positive(message = "Chi phí sửa phải lớn hơn 0")
        @Max(value = Limits.MAX_MONEY, message = "Chi phí sửa vượt quá giới hạn")
        Long cost) {
}
