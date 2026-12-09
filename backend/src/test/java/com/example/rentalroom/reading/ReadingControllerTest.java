package com.example.rentalroom.reading;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.rentalroom.common.GlobalExceptionHandler;
import com.example.rentalroom.reading.dto.ReadingRow;
import com.example.rentalroom.reading.dto.SaveReadingRequest;
import com.example.rentalroom.reading.dto.SaveReadingResponse;
import java.time.YearMonth;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(ReadingController.class)
@Import(GlobalExceptionHandler.class)
class ReadingControllerTest {

    @Autowired
    MockMvc mockMvc;

    @MockitoBean
    ReadingService readingService;

    @Test
    void listReturnsRowsForPeriod() throws Exception {
        when(readingService.listForPeriod(YearMonth.of(2026, 12))).thenReturn(
                List.of(new ReadingRow(1L, "P101", "Nguyễn Văn A", 1200, 340, null, null, false, null, 0)));

        mockMvc.perform(get("/api/readings").param("period", "2026-12"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].roomCode").value("P101"))
                .andExpect(jsonPath("$[0].previousElectricity").value(1200))
                .andExpect(jsonPath("$[0].electricity").doesNotExist());
    }

    @Test
    void badPeriodFormatReturns400() throws Exception {
        mockMvc.perform(get("/api/readings").param("period", "2026-13"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Dữ liệu gửi lên không hợp lệ"));
    }

    @Test
    void saveReturnsRowAndWarnings() throws Exception {
        ReadingRow row = new ReadingRow(1L, "P101", "Nguyễn Văn A", 1200, 340, 1325L, 352L, false, 9L, 2);
        when(readingService.save(eq(1L), eq(YearMonth.of(2026, 12)), any(SaveReadingRequest.class)))
                .thenReturn(new SaveReadingResponse(row, List.of("cảnh báo")));

        mockMvc.perform(put("/api/readings/1/2026-12")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"electricity\":1325,\"water\":352}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.row.electricity").value(1325))
                .andExpect(jsonPath("$.warnings[0]").value("cảnh báo"));

        verify(readingService).save(eq(1L), eq(YearMonth.of(2026, 12)), eq(new SaveReadingRequest(1325, 352)));
    }

    @Test
    void rejectsNegativeElectricity() throws Exception {
        mockMvc.perform(put("/api/readings/1/2026-12")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"electricity\":-1,\"water\":352}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Chỉ số điện không được âm"));
    }

    @Test
    void rejectsWaterOverLimit() throws Exception {
        mockMvc.perform(put("/api/readings/1/2026-12")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"electricity\":1,\"water\":10000000}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Chỉ số nước vượt quá giới hạn"));
    }

    @Test
    void rejectsFractionalReading() throws Exception {
        mockMvc.perform(put("/api/readings/1/2026-12")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"electricity\":12.5,\"water\":352}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Dữ liệu gửi lên không hợp lệ"));
    }

    @Test
    void badPeriodInPathReturns400() throws Exception {
        mockMvc.perform(put("/api/readings/1/2026-13")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"electricity\":1325,\"water\":352}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Dữ liệu gửi lên không hợp lệ"));
    }
}
