package com.example.rentalroom.contract.dto;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

/** memberId = the member row of the co-occupant who takes over the contract. */
public record TransferRequest(
        @NotNull(message = "Chưa chọn người nhận hợp đồng") Long memberId,
        @NotNull(message = "Chưa nhập ngày chuyển giao") LocalDate date) {
}
