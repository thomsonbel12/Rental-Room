package com.example.rentalroom.resident;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.rentalroom.common.GlobalExceptionHandler;
import com.example.rentalroom.contract.MemberRole;
import com.example.rentalroom.resident.dto.ResidentResponse;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(ResidentController.class)
@Import(GlobalExceptionHandler.class)
class ResidentControllerTest {

    @Autowired
    MockMvc mockMvc;

    @MockitoBean
    ResidentService residentService;

    @Test
    void listsResidents() throws Exception {
        when(residentService.list()).thenReturn(List.of(new ResidentResponse(1L, "AN", "0901234567", 3L, "P101",
                7L, MemberRole.HOLDER, LocalDate.of(2026, 1, 1), LocalDate.of(2026, 6, 30), 2)));

        mockMvc.perform(get("/api/residents"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].tenantId").value(1))
                .andExpect(jsonPath("$[0].fullName").value("AN"))
                .andExpect(jsonPath("$[0].phone").value("0901234567"))
                .andExpect(jsonPath("$[0].roomId").value(3))
                .andExpect(jsonPath("$[0].roomCode").value("P101"))
                .andExpect(jsonPath("$[0].contractId").value(7))
                .andExpect(jsonPath("$[0].role").value("HOLDER"))
                .andExpect(jsonPath("$[0].moveInDate").value("2026-01-01"))
                .andExpect(jsonPath("$[0].temporaryResidenceUntil").value("2026-06-30"))
                .andExpect(jsonPath("$[0].vehicleCount").value(2));
    }

    @Test
    void emptyWhenNobodyLivesHere() throws Exception {
        when(residentService.list()).thenReturn(List.of());

        mockMvc.perform(get("/api/residents"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }
}
