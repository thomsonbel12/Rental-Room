package com.example.rentalroom.expense.dto;

import com.example.rentalroom.expense.ExpenseCategory;
import java.time.LocalDate;

public record ExpenseResponse(Long id, LocalDate date, ExpenseCategory category, String description, long amount) {
}
