package com.example.rentalroom.contract.dto;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

public record MoveOutRequest(@NotNull(message = "Chưa nhập ngày dọn đi") LocalDate moveOutDate) {
}
