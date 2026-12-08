package com.example.rentalroom.room.dto;

import com.example.rentalroom.settings.dto.FixedFeeRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

/** The whole fee list of one room; it replaces the previous list. */
public record RoomFeesRequest(
        @NotNull(message = "Thiếu danh sách phí riêng")
        @Size(max = 10, message = "Tối đa 10 khoản phí riêng")
        List<@Valid FixedFeeRequest> fees) {
}
