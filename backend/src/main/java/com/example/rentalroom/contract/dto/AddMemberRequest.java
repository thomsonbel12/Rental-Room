package com.example.rentalroom.contract.dto;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

/** A person who moves in with the holder after the contract was created. */
public record AddMemberRequest(
        @NotNull(message = "Chưa chọn người") Long tenantId,
        @NotNull(message = "Chưa nhập ngày vào") LocalDate moveInDate) {
}
