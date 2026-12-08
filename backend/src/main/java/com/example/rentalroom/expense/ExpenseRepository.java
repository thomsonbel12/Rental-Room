package com.example.rentalroom.expense;

import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ExpenseRepository extends JpaRepository<Expense, Long> {

    /** Expenses dated from first to last (both inclusive). */
    List<Expense> findAllByDateBetweenOrderByDateAscIdAsc(LocalDate first, LocalDate last);
}
