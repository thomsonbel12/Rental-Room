package com.example.rentalroom.expense;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.rentalroom.common.GlobalExceptionHandler;
import com.example.rentalroom.expense.dto.ExpenseRequest;
import com.example.rentalroom.expense.dto.ExpenseResponse;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(ExpenseController.class)
@Import(GlobalExceptionHandler.class)
class ExpenseControllerTest {

    @Autowired
    MockMvc mockMvc;

    @MockitoBean
    ExpenseService expenseService;

    private static final ExpenseResponse REPAIR = new ExpenseResponse(
            1L, LocalDate.of(2026, 12, 5), ExpenseCategory.REPAIR, "Sửa cửa", 200_000);

    @Test
    void listsTheMonth() throws Exception {
        when(expenseService.list(YearMonth.of(2026, 12))).thenReturn(List.of(REPAIR));

        mockMvc.perform(get("/api/expenses").param("period", "2026-12"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].date").value("2026-12-05"))
                .andExpect(jsonPath("$[0].category").value("REPAIR"))
                .andExpect(jsonPath("$[0].amount").value(200_000));
    }

    @Test
    void rejectsMissingPeriod() throws Exception {
        mockMvc.perform(get("/api/expenses")).andExpect(status().isBadRequest());
    }

    @Test
    void createReturns201() throws Exception {
        when(expenseService.create(any(ExpenseRequest.class))).thenReturn(REPAIR);

        mockMvc.perform(post("/api/expenses")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"date\":\"2026-12-05\",\"category\":\"REPAIR\",\"description\":\"Sửa cửa\","
                                + "\"amount\":200000}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(1));
    }

    @Test
    void rejectsZeroAmount() throws Exception {
        mockMvc.perform(post("/api/expenses")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"date\":\"2026-12-05\",\"category\":\"REPAIR\",\"description\":\"Sửa cửa\","
                                + "\"amount\":0}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Số tiền chi phải lớn hơn 0"));
    }

    @Test
    void rejectsBlankDescription() throws Exception {
        mockMvc.perform(post("/api/expenses")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"date\":\"2026-12-05\",\"category\":\"OTHER\",\"description\":\" \","
                                + "\"amount\":1000}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Nội dung chi không được trống"));
    }

    @Test
    void rejectsMissingDate() throws Exception {
        mockMvc.perform(post("/api/expenses")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"category\":\"OTHER\",\"description\":\"X\",\"amount\":1000}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Chưa nhập ngày chi"));
    }

    @Test
    void deleteReturns204() throws Exception {
        mockMvc.perform(delete("/api/expenses/1")).andExpect(status().isNoContent());

        verify(expenseService).delete(1L);
    }
}
