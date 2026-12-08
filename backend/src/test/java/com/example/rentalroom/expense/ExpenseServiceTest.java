package com.example.rentalroom.expense;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.expense.dto.ExpenseRequest;
import com.example.rentalroom.expense.dto.ExpenseResponse;
import java.time.LocalDate;
import java.time.YearMonth;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

/** Real H2 database (rolled back after each test): the month filter is a date-range query. */
@SpringBootTest
@Transactional
class ExpenseServiceTest {

    private static final YearMonth DEC = YearMonth.of(2026, 12);

    @Autowired
    ExpenseService expenseService;

    private ExpenseResponse spend(LocalDate date, String description, long amount) {
        return expenseService.create(new ExpenseRequest(date, ExpenseCategory.REPAIR, description, amount));
    }

    @Test
    void listsOnlyTheMonthOrderedByDate() {
        spend(LocalDate.of(2026, 12, 20), "Sửa ống nước", 300_000);
        spend(LocalDate.of(2026, 12, 1), "Thay bóng đèn", 50_000);
        spend(LocalDate.of(2026, 12, 31), "Cuối tháng", 10_000);
        spend(LocalDate.of(2026, 11, 30), "Tháng trước", 99_000);
        spend(LocalDate.of(2027, 1, 1), "Tháng sau", 99_000);

        assertThat(expenseService.list(DEC)).extracting(ExpenseResponse::description)
                .containsExactly("Thay bóng đèn", "Sửa ống nước", "Cuối tháng");
    }

    @Test
    void createTrimsDescriptionAndKeepsFields() {
        ExpenseResponse created = expenseService.create(new ExpenseRequest(
                LocalDate.of(2026, 12, 5), ExpenseCategory.UTILITY, "  Tiền điện tổng ", 1_250_000));

        assertThat(created.id()).isNotNull();
        assertThat(created).isEqualTo(new ExpenseResponse(created.id(), LocalDate.of(2026, 12, 5),
                ExpenseCategory.UTILITY, "Tiền điện tổng", 1_250_000));
    }

    @Test
    void deleteRemovesTheExpense() {
        ExpenseResponse created = spend(LocalDate.of(2026, 12, 5), "Sửa cửa", 200_000);

        expenseService.delete(created.id());

        assertThat(expenseService.list(DEC)).isEmpty();
    }

    @Test
    void deleteUnknownThrowsNotFound() {
        assertThatThrownBy(() -> expenseService.delete(999_999L))
                .isInstanceOf(BusinessException.class)
                .hasMessage("Không tìm thấy khoản chi");
    }
}
