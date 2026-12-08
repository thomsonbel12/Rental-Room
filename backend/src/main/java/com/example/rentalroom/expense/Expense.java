package com.example.rentalroom.expense;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;

/** One amount the landlord paid out, in VND. */
@Entity
@Table(name = "expense")
public class Expense {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "expense_date", nullable = false)
    private LocalDate date;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ExpenseCategory category;

    @Column(nullable = false, length = 200)
    private String description;

    @Column(nullable = false)
    private long amount;

    protected Expense() {
        // required by JPA
    }

    public Expense(LocalDate date, ExpenseCategory category, String description, long amount) {
        this.date = date;
        this.category = category;
        this.description = description;
        this.amount = amount;
    }

    /** Rename (e.g. a finished repair request was renamed or moved to another room). */
    public void describe(String description) {
        this.description = description;
    }

    public Long getId() {
        return id;
    }

    public LocalDate getDate() {
        return date;
    }

    public ExpenseCategory getCategory() {
        return category;
    }

    public String getDescription() {
        return description;
    }

    public long getAmount() {
        return amount;
    }
}
