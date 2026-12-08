package com.example.rentalroom.maintenance;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.common.GlobalExceptionHandler;
import com.example.rentalroom.maintenance.dto.CompleteMaintenanceRequest;
import com.example.rentalroom.maintenance.dto.CreateMaintenanceRequest;
import com.example.rentalroom.maintenance.dto.MaintenanceResponse;
import com.example.rentalroom.maintenance.dto.UpdateMaintenanceRequest;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(MaintenanceController.class)
@Import(GlobalExceptionHandler.class)
class MaintenanceControllerTest {

    @Autowired
    MockMvc mockMvc;

    @MockitoBean
    MaintenanceService maintenanceService;

    private static final MaintenanceResponse TAP = new MaintenanceResponse(1L, 7L, "P101", "Vòi nước rỉ", null,
            MaintenanceStatus.DONE, LocalDate.of(2026, 12, 1), LocalDate.of(2026, 12, 5), 150_000L, 9L);

    @Test
    void listsWithOptionalFilters() throws Exception {
        when(maintenanceService.list(MaintenanceStatus.DONE, 7L)).thenReturn(List.of(TAP));

        mockMvc.perform(get("/api/maintenance").param("status", "DONE").param("roomId", "7"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].roomCode").value("P101"))
                .andExpect(jsonPath("$[0].status").value("DONE"))
                .andExpect(jsonPath("$[0].reportedDate").value("2026-12-01"))
                .andExpect(jsonPath("$[0].resolvedDate").value("2026-12-05"))
                .andExpect(jsonPath("$[0].cost").value(150_000))
                .andExpect(jsonPath("$[0].expenseId").value(9));
    }

    @Test
    void listsAllWithoutFilters() throws Exception {
        when(maintenanceService.list(null, null)).thenReturn(List.of());

        mockMvc.perform(get("/api/maintenance")).andExpect(status().isOk()).andExpect(jsonPath("$").isEmpty());
    }

    @Test
    void rejectsUnknownStatusFilter() throws Exception {
        mockMvc.perform(get("/api/maintenance").param("status", "BROKEN"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Dữ liệu gửi lên không hợp lệ"));
    }

    @Test
    void createReturns201() throws Exception {
        when(maintenanceService.create(any(CreateMaintenanceRequest.class))).thenReturn(TAP);

        mockMvc.perform(post("/api/maintenance").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"roomId\":7,\"title\":\"Vòi nước rỉ\",\"reportedDate\":\"2026-12-01\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(1));
    }

    @Test
    void createRejectsBlankTitle() throws Exception {
        mockMvc.perform(post("/api/maintenance").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\" \",\"reportedDate\":\"2026-12-01\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Chưa nhập việc cần sửa"));
    }

    @Test
    void createRejectsMissingReportedDate() throws Exception {
        mockMvc.perform(post("/api/maintenance").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Đèn\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Chưa nhập ngày báo"));
    }

    @Test
    void createRejectsTooLongTitle() throws Exception {
        String title = "x".repeat(121);
        mockMvc.perform(post("/api/maintenance").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"" + title + "\",\"reportedDate\":\"2026-12-01\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Việc cần sửa tối đa 120 ký tự"));
    }

    @Test
    void updateReturnsResponse() throws Exception {
        when(maintenanceService.update(eq(1L), any(UpdateMaintenanceRequest.class))).thenReturn(TAP);

        mockMvc.perform(put("/api/maintenance/1").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Vòi\",\"reportedDate\":\"2026-12-01\",\"status\":\"IN_PROGRESS\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Vòi nước rỉ"));
    }

    @Test
    void updatePassesServiceErrorThrough() throws Exception {
        when(maintenanceService.update(eq(1L), any(UpdateMaintenanceRequest.class)))
                .thenThrow(BusinessException.badRequest("Muốn đánh dấu đã xong, hãy dùng Hoàn thành"));

        mockMvc.perform(put("/api/maintenance/1").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Vòi\",\"reportedDate\":\"2026-12-01\",\"status\":\"DONE\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Muốn đánh dấu đã xong, hãy dùng Hoàn thành"));
    }

    @Test
    void completeReturnsResponse() throws Exception {
        when(maintenanceService.complete(eq(1L), any(CompleteMaintenanceRequest.class))).thenReturn(TAP);

        mockMvc.perform(post("/api/maintenance/1/complete").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"resolvedDate\":\"2026-12-05\",\"cost\":150000}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.expenseId").value(9));
    }

    @Test
    void completeRejectsZeroCost() throws Exception {
        mockMvc.perform(post("/api/maintenance/1/complete").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"resolvedDate\":\"2026-12-05\",\"cost\":0}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Chi phí sửa phải lớn hơn 0"));
    }

    @Test
    void completeRejectsFractionalCost() throws Exception {
        mockMvc.perform(post("/api/maintenance/1/complete").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"resolvedDate\":\"2026-12-05\",\"cost\":1500.5}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void completeRejectsMissingResolvedDate() throws Exception {
        mockMvc.perform(post("/api/maintenance/1/complete").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"cost\":1000}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Chưa nhập ngày sửa xong"));
    }

    @Test
    void completeConflictIs409() throws Exception {
        when(maintenanceService.complete(eq(1L), any(CompleteMaintenanceRequest.class)))
                .thenThrow(BusinessException.conflict("Phiếu này đã hoàn thành"));

        mockMvc.perform(post("/api/maintenance/1/complete").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"resolvedDate\":\"2026-12-05\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Phiếu này đã hoàn thành"));
    }

    @Test
    void reopenReturnsResponse() throws Exception {
        when(maintenanceService.reopen(1L)).thenReturn(TAP);

        mockMvc.perform(post("/api/maintenance/1/reopen")).andExpect(status().isOk());
    }

    @Test
    void deleteReturns204() throws Exception {
        mockMvc.perform(delete("/api/maintenance/1")).andExpect(status().isNoContent());

        verify(maintenanceService).delete(1L);
    }
}
