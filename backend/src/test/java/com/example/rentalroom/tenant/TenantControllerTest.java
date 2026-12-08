package com.example.rentalroom.tenant;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.common.GlobalExceptionHandler;
import com.example.rentalroom.tenant.dto.TenantRequest;
import com.example.rentalroom.tenant.dto.TenantResponse;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(TenantController.class)
@Import(GlobalExceptionHandler.class)
class TenantControllerTest {

    @Autowired
    MockMvc mockMvc;

    @MockitoBean
    TenantService tenantService;

    @Test
    void rejectsInvalidPhone() throws Exception {
        mockMvc.perform(post("/api/tenants")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Nguyễn Văn A\",\"phone\":\"12345\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0"));
    }

    @Test
    void rejectsMissingPhone() throws Exception {
        mockMvc.perform(post("/api/tenants")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Nguyễn Văn A\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Số điện thoại không được trống"));
    }

    @Test
    void rejectsInvalidIdNumber() throws Exception {
        mockMvc.perform(post("/api/tenants")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Nguyễn Văn A\",\"phone\":\"0901234567\",\"idNumber\":\"123\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("CCCD phải gồm 12 chữ số"));
    }

    @Test
    void acceptsMissingIdNumber() throws Exception {
        when(tenantService.create(any(TenantRequest.class)))
                .thenReturn(new TenantResponse(1L, "Nguyễn Văn A", "0901234567", null, null, null, null));

        mockMvc.perform(post("/api/tenants")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Nguyễn Văn A\",\"phone\":\"0901234567\",\"idNumber\":null}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.fullName").value("Nguyễn Văn A"));
    }

    @Test
    void getMissingTenantReturns404() throws Exception {
        when(tenantService.update(eq(999L), any(TenantRequest.class)))
                .thenThrow(BusinessException.notFound("Không tìm thấy người thuê"));

        mockMvc.perform(put("/api/tenants/999")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Nguyễn Văn A\",\"phone\":\"0901234567\"}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Không tìm thấy người thuê"));
    }

    @Test
    void returnsResidenceAndVehicleFields() throws Exception {
        when(tenantService.create(any(TenantRequest.class))).thenReturn(new TenantResponse(1L, "NGUYỄN VĂN A",
                "0901234567", null, "Huế", "59-X1 123.45", java.time.LocalDate.of(2027, 6, 30)));

        mockMvc.perform(post("/api/tenants")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Nguyễn Văn A\",\"phone\":\"0901234567\",\"hometown\":\"Huế\","
                                + "\"licensePlate\":\"59-x1 123.45\",\"temporaryResidenceUntil\":\"2027-06-30\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.hometown").value("Huế"))
                .andExpect(jsonPath("$.licensePlate").value("59-X1 123.45"))
                .andExpect(jsonPath("$.temporaryResidenceUntil").value("2027-06-30"));
    }

    @Test
    void rejectsLicensePlateWithSymbols() throws Exception {
        mockMvc.perform(post("/api/tenants")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Nguyễn Văn A\",\"phone\":\"0901234567\",\"licensePlate\":\"59<X1>\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Biển số xe chỉ gồm chữ, số, khoảng trắng, dấu chấm và gạch ngang"));
    }

    @Test
    void rejectsTooLongHometown() throws Exception {
        mockMvc.perform(post("/api/tenants")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Nguyễn Văn A\",\"phone\":\"0901234567\",\"hometown\":\""
                                + "a".repeat(101) + "\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Quê quán tối đa 100 ký tự"));
    }
}
