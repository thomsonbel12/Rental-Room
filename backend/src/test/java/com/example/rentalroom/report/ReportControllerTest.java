package com.example.rentalroom.report;

import static org.hamcrest.Matchers.nullValue;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.common.GlobalExceptionHandler;
import com.example.rentalroom.report.dto.MonthReport;
import com.example.rentalroom.report.dto.RoomReport;
import com.example.rentalroom.report.dto.YearTotals;
import com.example.rentalroom.report.dto.YearlyReportResponse;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(ReportController.class)
@Import(GlobalExceptionHandler.class)
class ReportControllerTest {

    @Autowired
    MockMvc mockMvc;

    @MockitoBean
    ReportService reportService;

    @Test
    void returnsTheYearlyReport() throws Exception {
        when(reportService.yearly(2026)).thenReturn(new YearlyReportResponse(2026,
                List.of(new MonthReport("2026-01", 5_000_000, 3_000_000, 2_000_000, 500_000, 2_500_000, 3, 4, 75),
                        new MonthReport("2026-12", 0, 0, 0, 0, 0, 0, 4, null)),
                List.of(new RoomReport(7L, "P101", 5_000_000, 3_000_000, 2_000_000, 1)),
                new YearTotals(5_000_000, 3_000_000, 2_000_000, 500_000, 2_500_000, 75)));

        mockMvc.perform(get("/api/reports/yearly").param("year", "2026"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.year").value(2026))
                .andExpect(jsonPath("$.months[0].period").value("2026-01"))
                .andExpect(jsonPath("$.months[0].invoicedTotal").value(5_000_000))
                .andExpect(jsonPath("$.months[0].paidTotal").value(3_000_000))
                .andExpect(jsonPath("$.months[0].unpaidTotal").value(2_000_000))
                .andExpect(jsonPath("$.months[0].expenseTotal").value(500_000))
                .andExpect(jsonPath("$.months[0].profit").value(2_500_000))
                .andExpect(jsonPath("$.months[0].occupiedRooms").value(3))
                .andExpect(jsonPath("$.months[0].totalRooms").value(4))
                .andExpect(jsonPath("$.months[0].occupancyPercent").value(75))
                .andExpect(jsonPath("$.months[1].occupancyPercent").value(nullValue()))
                .andExpect(jsonPath("$.rooms[0].roomId").value(7))
                .andExpect(jsonPath("$.rooms[0].roomCode").value("P101"))
                .andExpect(jsonPath("$.rooms[0].monthsInvoiced").value(1))
                .andExpect(jsonPath("$.totals.profit").value(2_500_000))
                .andExpect(jsonPath("$.totals.averageOccupancyPercent").value(75));
    }

    @Test
    void yearOutOfRangeIs400WithMessage() throws Exception {
        when(reportService.yearly(1999)).thenThrow(BusinessException.badRequest("Năm phải từ 2000 đến 2100"));

        mockMvc.perform(get("/api/reports/yearly").param("year", "1999"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Năm phải từ 2000 đến 2100"));
    }

    @Test
    void missingOrNonNumericYearIs400() throws Exception {
        mockMvc.perform(get("/api/reports/yearly"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").exists());
        mockMvc.perform(get("/api/reports/yearly").param("year", "abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Dữ liệu gửi lên không hợp lệ"));
        verify(reportService, never()).yearly(anyInt());
    }
}