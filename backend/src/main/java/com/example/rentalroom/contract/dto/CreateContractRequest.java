package com.example.rentalroom.contract.dto;

import com.example.rentalroom.common.Limits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;

/**
 * monthlyRent may be null: the contract then takes the room's current rent. expectedEndDate is optional.
 * occupantIds (people living with the tenant) may be null or empty.
 */
public record CreateContractRequest(
        @NotNull(message = "Chưa chọn phòng") Long roomId,
        @NotNull(message = "Chưa chọn người thuê") Long tenantId,
        @NotNull(message = "Chưa nhập ngày bắt đầu") LocalDate startDate,
        @PositiveOrZero(message = "Tiền phòng không được âm")
        @Max(value = Limits.MAX_MONEY, message = "Tiền phòng vượt quá giới hạn") Long monthlyRent,
        @PositiveOrZero(message = "Tiền cọc không được âm")
        @Max(value = Limits.MAX_MONEY, message = "Tiền cọc vượt quá giới hạn") long deposit,
        @PositiveOrZero(message = "Chỉ số điện không được âm")
        @Max(value = Limits.MAX_READING, message = "Chỉ số điện vượt quá giới hạn") long startElectricity,
        @PositiveOrZero(message = "Chỉ số nước không được âm")
        @Max(value = Limits.MAX_READING, message = "Chỉ số nước vượt quá giới hạn") long startWater,
        LocalDate expectedEndDate,
        @Size(max = 10, message = "Tối đa 10 người ở cùng")
        List<@NotNull(message = "Thiếu người ở cùng") Long> occupantIds) {

    /** Without an expected end date (the field is optional). */
    public CreateContractRequest(Long roomId, Long tenantId, LocalDate startDate, Long monthlyRent, long deposit,
            long startElectricity, long startWater) {
        this(roomId, tenantId, startDate, monthlyRent, deposit, startElectricity, startWater, null, null);
    }

    /** Without co-occupants. */
    public CreateContractRequest(Long roomId, Long tenantId, LocalDate startDate, Long monthlyRent, long deposit,
            long startElectricity, long startWater, LocalDate expectedEndDate) {
        this(roomId, tenantId, startDate, monthlyRent, deposit, startElectricity, startWater, expectedEndDate, null);
    }
}
