package com.example.rentalroom.contract.dto;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

public record EndContractRequest(@NotNull(message = "Chưa nhập ngày kết thúc") LocalDate endDate) {
}
