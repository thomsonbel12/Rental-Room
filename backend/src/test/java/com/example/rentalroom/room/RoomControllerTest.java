package com.example.rentalroom.room;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.rentalroom.billing.FeeItem;
import com.example.rentalroom.common.GlobalExceptionHandler;
import com.example.rentalroom.room.dto.RoomFeesRequest;
import com.example.rentalroom.room.dto.RoomRequest;
import com.example.rentalroom.room.dto.RoomResponse;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(RoomController.class)
@Import(GlobalExceptionHandler.class)
class RoomControllerTest {

    @Autowired
    MockMvc mockMvc;

    @MockitoBean
    RoomService roomService;

    @MockitoBean
    RoomFeeService roomFeeService;

    @Test
    void createReturns201() throws Exception {
        when(roomService.create(any(RoomRequest.class)))
                .thenReturn(new RoomResponse(1L, "P101", 2_000_000, null, false, false));

        mockMvc.perform(post("/api/rooms")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"P101\",\"monthlyRent\":2000000}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.code").value("P101"));
    }

    @Test
    void rejectsNegativeRent() throws Exception {
        mockMvc.perform(post("/api/rooms")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"P101\",\"monthlyRent\":-1}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Tiền phòng không được âm"));
    }

    @Test
    void rejectsCodeWithSlash() throws Exception {
        mockMvc.perform(post("/api/rooms")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"A/1\",\"monthlyRent\":1000000}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void listsRoomFees() throws Exception {
        when(roomFeeService.list(1L)).thenReturn(List.of(new FeeItem("Máy lạnh", 200_000)));

        mockMvc.perform(get("/api/rooms/1/fees"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Máy lạnh"))
                .andExpect(jsonPath("$[0].amount").value(200_000));
    }

    @Test
    void replacesRoomFees() throws Exception {
        when(roomFeeService.replace(eq(1L), any(RoomFeesRequest.class)))
                .thenReturn(List.of(new FeeItem("Chỗ để xe", 100_000)));

        mockMvc.perform(put("/api/rooms/1/fees")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fees\":[{\"name\":\"Chỗ để xe\",\"amount\":100000}]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Chỗ để xe"));
    }

    @Test
    void rejectsNegativeRoomFee() throws Exception {
        mockMvc.perform(put("/api/rooms/1/fees")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fees\":[{\"name\":\"Máy lạnh\",\"amount\":-1}]}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Số tiền phí không được âm"));
    }

    @Test
    void rejectsMissingRoomFeeList() throws Exception {
        mockMvc.perform(put("/api/rooms/1/fees")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Thiếu danh sách phí riêng"));
    }
}
