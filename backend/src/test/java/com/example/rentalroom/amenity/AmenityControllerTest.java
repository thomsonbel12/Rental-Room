package com.example.rentalroom.amenity;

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

import com.example.rentalroom.amenity.dto.AmenityRequest;
import com.example.rentalroom.amenity.dto.AmenityResponse;
import com.example.rentalroom.amenity.dto.RoomAmenitiesRequest;
import com.example.rentalroom.amenity.dto.RoomAmenityResponse;
import com.example.rentalroom.common.GlobalExceptionHandler;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest({AmenityController.class, RoomAmenityController.class})
@Import(GlobalExceptionHandler.class)
class AmenityControllerTest {

    @Autowired
    MockMvc mockMvc;

    @MockitoBean
    AmenityService amenityService;

    @MockitoBean
    RoomAmenityService roomAmenityService;

    private org.springframework.test.web.servlet.ResultActions sendJson(
            org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder request, String json)
            throws Exception {
        return mockMvc.perform(request.contentType(MediaType.APPLICATION_JSON).content(json));
    }

    @Test
    void listsAmenities() throws Exception {
        when(amenityService.list()).thenReturn(List.of(new AmenityResponse(1L, "Máy lạnh")));

        mockMvc.perform(get("/api/amenities"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Máy lạnh"));
    }

    @Test
    void createReturns201() throws Exception {
        when(amenityService.create(any(AmenityRequest.class))).thenReturn(new AmenityResponse(9L, "Bàn"));

        sendJson(post("/api/amenities"), "{\"name\":\"Bàn\"}")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(9));
    }

    @Test
    void rejectsBlankName() throws Exception {
        sendJson(post("/api/amenities"), "{\"name\":\"  \"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Tên nội thất không được trống"));
    }

    @Test
    void renames() throws Exception {
        when(amenityService.rename(eq(9L), any(AmenityRequest.class))).thenReturn(new AmenityResponse(9L, "Bàn học"));

        sendJson(put("/api/amenities/9"), "{\"name\":\"Bàn học\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Bàn học"));
    }

    @Test
    void deleteReturns204() throws Exception {
        mockMvc.perform(delete("/api/amenities/9")).andExpect(status().isNoContent());

        verify(amenityService).delete(9L);
    }

    @Test
    void listsRoomAmenities() throws Exception {
        when(roomAmenityService.list(1L)).thenReturn(List.of(
                new RoomAmenityResponse(2L, "Máy lạnh", 1, AmenityCondition.REPAIRING, null)));

        mockMvc.perform(get("/api/rooms/1/amenities"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Máy lạnh"))
                .andExpect(jsonPath("$[0].condition").value("REPAIRING"));
    }

    @Test
    void replacesRoomAmenities() throws Exception {
        when(roomAmenityService.replace(eq(1L), any(RoomAmenitiesRequest.class))).thenReturn(List.of());

        sendJson(put("/api/rooms/1/amenities"),
                "{\"items\":[{\"amenityId\":2,\"quantity\":1,\"condition\":\"GOOD\",\"note\":null}]}")
                .andExpect(status().isOk());
    }

    @Test
    void rejectsZeroQuantity() throws Exception {
        sendJson(put("/api/rooms/1/amenities"),
                "{\"items\":[{\"amenityId\":2,\"quantity\":0,\"condition\":\"GOOD\"}]}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Số lượng phải từ 1 đến 99"));
    }

    @Test
    void rejectsUnknownCondition() throws Exception {
        sendJson(put("/api/rooms/1/amenities"),
                "{\"items\":[{\"amenityId\":2,\"quantity\":1,\"condition\":\"NEW\"}]}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Dữ liệu gửi lên không hợp lệ"));
    }

    @Test
    void rejectsMissingCondition() throws Exception {
        sendJson(put("/api/rooms/1/amenities"), "{\"items\":[{\"amenityId\":2,\"quantity\":1}]}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Thiếu tình trạng nội thất"));
    }
}
