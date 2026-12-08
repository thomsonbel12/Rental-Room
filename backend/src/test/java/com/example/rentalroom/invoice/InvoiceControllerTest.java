package com.example.rentalroom.invoice;

import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.common.GlobalExceptionHandler;
import com.example.rentalroom.invoice.dto.GenerateInvoicesResponse;
import com.example.rentalroom.invoice.dto.InvoiceDetail;
import com.example.rentalroom.invoice.dto.InvoiceSummary;
import com.example.rentalroom.invoice.dto.SkippedRoom;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(InvoiceController.class)
@Import(GlobalExceptionHandler.class)
class InvoiceControllerTest {

    @Autowired
    MockMvc mockMvc;

    @MockitoBean
    InvoiceService invoiceService;

    @Test
    void getMissingReturns404() throws Exception {
        when(invoiceService.get(999L)).thenThrow(BusinessException.notFound("Không tìm thấy hoá đơn"));

        mockMvc.perform(get("/api/invoices/999"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Không tìm thấy hoá đơn"));
    }

    @Test
    void generateReturnsCreatedAndSkipped() throws Exception {
        when(invoiceService.generate(YearMonth.of(2026, 12), null)).thenReturn(new GenerateInvoicesResponse(
                List.of(new InvoiceSummary(1L, 5L, "P101", "Nguyễn Văn A", YearMonth.of(2026, 12), 3_307_500,
                        InvoiceStatus.UNPAID)),
                List.of(new SkippedRoom("P102", "Không có hợp đồng trong tháng"))));

        mockMvc.perform(post("/api/invoices/generate").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"period\":\"2026-12\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.created[0].total").value(3_307_500))
                .andExpect(jsonPath("$.created[0].period").value("2026-12"))
                .andExpect(jsonPath("$.skipped[0].roomCode").value("P102"));
    }

    @Test
    void generateWithoutPeriodReturns400() throws Exception {
        mockMvc.perform(post("/api/invoices/generate").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Chưa chọn tháng"));
    }

    @Test
    void generateWithMalformedPeriodReturns400() throws Exception {
        mockMvc.perform(post("/api/invoices/generate").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"period\":\"2026-13\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Dữ liệu gửi lên không hợp lệ"));
    }

    @Test
    void payReturnsPaidInvoice() throws Exception {
        when(invoiceService.markPaid(1L)).thenReturn(new InvoiceDetail(1L, "P101", "Nguyễn Văn A",
                YearMonth.of(2026, 12), 1200, 1325, 340, 352, List.of(), 3_307_500, InvoiceStatus.PAID,
                LocalDateTime.of(2026, 12, 31, 9, 0)));

        mockMvc.perform(post("/api/invoices/1/pay"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PAID"))
                .andExpect(jsonPath("$.paidAt").exists());
    }

    @Test
    void payTwiceReturns409() throws Exception {
        when(invoiceService.markPaid(1L)).thenThrow(BusinessException.conflict("Hoá đơn đã được thanh toán"));

        mockMvc.perform(post("/api/invoices/1/pay"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Hoá đơn đã được thanh toán"));
    }

    @Test
    void deleteReturns204() throws Exception {
        mockMvc.perform(delete("/api/invoices/1"))
                .andExpect(status().isNoContent());

        verify(invoiceService).delete(1L);
    }

    @Test
    void deletePaidInvoiceReturns409() throws Exception {
        doThrow(BusinessException.conflict("Hoá đơn đã thanh toán, không thể xoá"))
                .when(invoiceService).delete(1L);

        mockMvc.perform(delete("/api/invoices/1"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Hoá đơn đã thanh toán, không thể xoá"));
    }

    @Test
    void listReturnsInvoicesOfPeriod() throws Exception {
        when(invoiceService.list(YearMonth.of(2026, 12))).thenReturn(List.of(
                new InvoiceSummary(1L, 5L, "P101", "Nguyễn Văn A", YearMonth.of(2026, 12), 3_307_500,
                        InvoiceStatus.UNPAID)));

        mockMvc.perform(get("/api/invoices").param("period", "2026-12"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].status").value("UNPAID"));
    }

    @Test
    void generatePassesRoomIdToService() throws Exception {
        when(invoiceService.generate(YearMonth.of(2026, 11), 5L))
                .thenReturn(new GenerateInvoicesResponse(List.of(), List.of(new SkippedRoom("P101", "Đã có hoá đơn"))));

        mockMvc.perform(post("/api/invoices/generate").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"period\":\"2026-11\",\"roomId\":5}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.skipped[0].reason").value("Đã có hoá đơn"));
        verify(invoiceService).generate(YearMonth.of(2026, 11), 5L);
    }

    @Test
    void listByRoomReturnsHistoryWithRoomId() throws Exception {
        when(invoiceService.listByRoom(5L)).thenReturn(List.of(
                new InvoiceSummary(2L, 5L, "P101", "Nguyễn Văn A", YearMonth.of(2026, 11), 3_000_000,
                        InvoiceStatus.PAID)));

        mockMvc.perform(get("/api/invoices/room/5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].roomId").value(5))
                .andExpect(jsonPath("$[0].period").value("2026-11"));
    }

    @Test
    void listByUnknownRoomReturns404() throws Exception {
        when(invoiceService.listByRoom(999L)).thenThrow(BusinessException.notFound("Không tìm thấy phòng"));

        mockMvc.perform(get("/api/invoices/room/999"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Không tìm thấy phòng"));
    }
}
