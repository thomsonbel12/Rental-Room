package com.example.rentalroom.vehicle;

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

import com.example.rentalroom.billing.FeeItem;
import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.common.GlobalExceptionHandler;
import com.example.rentalroom.vehicle.dto.CurrentVehicleResponse;
import com.example.rentalroom.vehicle.dto.VehicleRequest;
import com.example.rentalroom.vehicle.dto.VehicleResponse;
import java.time.YearMonth;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(VehicleController.class)
@Import(GlobalExceptionHandler.class)
class VehicleControllerTest {

    @Autowired
    MockMvc mockMvc;

    @MockitoBean
    VehicleService vehicleService;

    @MockitoBean
    VehicleFeeService vehicleFeeService;

    private static final VehicleResponse MOTORBIKE = new VehicleResponse(
            5L, 1L, VehicleType.MOTORBIKE, "59X1-123.45", 100_000, null);

    private static final String BODY =
            "{\"type\":\"MOTORBIKE\",\"plate\":\"59x1-123.45\",\"monthlyFee\":100000,\"note\":null}";

    @Test
    void listsVehiclesOfTenant() throws Exception {
        when(vehicleService.list(1L)).thenReturn(List.of(MOTORBIKE));

        mockMvc.perform(get("/api/tenants/1/vehicles"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(5))
                .andExpect(jsonPath("$[0].tenantId").value(1))
                .andExpect(jsonPath("$[0].type").value("MOTORBIKE"))
                .andExpect(jsonPath("$[0].plate").value("59X1-123.45"))
                .andExpect(jsonPath("$[0].monthlyFee").value(100_000));
    }

    @Test
    void listOfMissingTenantReturns404() throws Exception {
        when(vehicleService.list(999L)).thenThrow(BusinessException.notFound("Không tìm thấy người thuê"));

        mockMvc.perform(get("/api/tenants/999/vehicles"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Không tìm thấy người thuê"));
    }

    @Test
    void listsCurrentVehiclesWithOwnerAndRoom() throws Exception {
        when(vehicleService.listCurrent()).thenReturn(List.of(new CurrentVehicleResponse(
                5L, VehicleType.BICYCLE, null, 0, "Để trong nhà", 1L, "AN", 3L, "P101")));

        mockMvc.perform(get("/api/vehicles/current"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(5))
                .andExpect(jsonPath("$[0].type").value("BICYCLE"))
                .andExpect(jsonPath("$[0].plate").doesNotExist())
                .andExpect(jsonPath("$[0].monthlyFee").value(0))
                .andExpect(jsonPath("$[0].note").value("Để trong nhà"))
                .andExpect(jsonPath("$[0].tenantId").value(1))
                .andExpect(jsonPath("$[0].ownerName").value("AN"))
                .andExpect(jsonPath("$[0].roomId").value(3))
                .andExpect(jsonPath("$[0].roomCode").value("P101"));
    }

    @Test
    void createReturns201() throws Exception {
        when(vehicleService.create(eq(1L), any(VehicleRequest.class))).thenReturn(MOTORBIKE);

        mockMvc.perform(post("/api/tenants/1/vehicles").contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(5));
    }

    @Test
    void updateReturnsVehicle() throws Exception {
        when(vehicleService.update(eq(5L), any(VehicleRequest.class))).thenReturn(MOTORBIKE);

        mockMvc.perform(put("/api/vehicles/5").contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.plate").value("59X1-123.45"));
    }

    @Test
    void updateMissingVehicleReturns404() throws Exception {
        when(vehicleService.update(eq(999L), any(VehicleRequest.class)))
                .thenThrow(BusinessException.notFound("Không tìm thấy xe"));

        mockMvc.perform(put("/api/vehicles/999").contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Không tìm thấy xe"));
    }

    @Test
    void deleteReturns204() throws Exception {
        mockMvc.perform(delete("/api/vehicles/5")).andExpect(status().isNoContent());

        verify(vehicleService).delete(5L);
    }

    @Test
    void rejectsNegativeFee() throws Exception {
        mockMvc.perform(post("/api/tenants/1/vehicles")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"MOTORBIKE\",\"monthlyFee\":-1}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Phí gửi xe không được âm"));
    }

    @Test
    void rejectsMissingType() throws Exception {
        mockMvc.perform(post("/api/tenants/1/vehicles")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"monthlyFee\":0}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Chưa chọn loại xe"));
    }

    @Test
    void rejectsPlateWithSymbols() throws Exception {
        mockMvc.perform(post("/api/tenants/1/vehicles")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"MOTORBIKE\",\"plate\":\"59<X1>\",\"monthlyFee\":0}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message")
                        .value("Biển số xe chỉ gồm chữ, số, khoảng trắng, dấu chấm và gạch ngang"));
    }

    @Test
    void listsVehicleFeesOfRoomForMonth() throws Exception {
        when(vehicleFeeService.list(3L, YearMonth.of(2026, 2)))
                .thenReturn(List.of(new FeeItem("Gửi xe máy 59X1-123.45", 100_000)));

        mockMvc.perform(get("/api/rooms/3/vehicle-fees").param("period", "2026-02"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Gửi xe máy 59X1-123.45"))
                .andExpect(jsonPath("$[0].amount").value(100_000));
    }

    @Test
    void vehicleFeesOfMissingRoomReturns404() throws Exception {
        when(vehicleFeeService.list(999L, YearMonth.of(2026, 2)))
                .thenThrow(BusinessException.notFound("Không tìm thấy phòng"));

        mockMvc.perform(get("/api/rooms/999/vehicle-fees").param("period", "2026-02"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Không tìm thấy phòng"));
    }

    @Test
    void vehicleFeesWithBadPeriodReturns400() throws Exception {
        mockMvc.perform(get("/api/rooms/3/vehicle-fees").param("period", "2026-13"))
                .andExpect(status().isBadRequest());
    }
}
