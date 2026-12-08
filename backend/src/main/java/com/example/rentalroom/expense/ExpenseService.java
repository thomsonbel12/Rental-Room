package com.example.rentalroom.expense;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.expense.dto.ExpenseRequest;
import com.example.rentalroom.expense.dto.ExpenseResponse;
import java.time.YearMonth;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Landlord spending; the dashboard subtracts it from collected rent to show monthly profit/loss. */
@Service
public class ExpenseService {

    private final ExpenseRepository expenseRepository;

    public ExpenseService(ExpenseRepository expenseRepository) {
        this.expenseRepository = expenseRepository;
    }

    @Transactional(readOnly = true)
    public List<ExpenseResponse> list(YearMonth period) {
        return expenseRepository.findAllByDateBetweenOrderByDateAscIdAsc(period.atDay(1), period.atEndOfMonth())
                .stream().map(this::toResponse).toList();
    }

    @Transactional
    public ExpenseResponse create(ExpenseRequest request) {
        Expense expense = new Expense(request.date(), request.category(), request.description().trim(),
                request.amount());
        return toResponse(expenseRepository.save(expense));
    }

    @Transactional
    public void delete(Long id) {
        Expense expense = expenseRepository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("Không tìm thấy khoản chi"));
        expenseRepository.delete(expense);
    }

    private ExpenseResponse toResponse(Expense expense) {
        return new ExpenseResponse(expense.getId(), expense.getDate(), expense.getCategory(),
                expense.getDescription(), expense.getAmount());
    }
}
