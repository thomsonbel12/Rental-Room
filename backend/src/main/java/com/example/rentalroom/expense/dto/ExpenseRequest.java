package com.example.rentalroom.expense.dto;

import com.example.rentalroom.common.Limits;
import com.example.rentalroom.expense.ExpenseCategory;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record ExpenseRequest(
        @NotNull(message = "Chưa nhập ngày chi")
        LocalDate date,

        @NotNull(message = "Chưa chọn loại chi")
        ExpenseCategory category,

        @NotBlank(message = "Nội dung chi không được trống")
        @Size(max = 200, message = "Nội dung chi tối đa 200 ký tự")
        String description,

        @Positive(message = "Số tiền chi phải lớn hơn 0")
        @Max(value = Limits.MAX_MONEY, message = "Số tiền chi vượt quá giới hạn")
        long amount) {
}
