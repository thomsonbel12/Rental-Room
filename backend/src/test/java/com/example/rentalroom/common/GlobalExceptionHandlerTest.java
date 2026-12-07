package com.example.rentalroom.common;

import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@WebMvcTest(GlobalExceptionHandlerTest.ThrowingController.class)
@Import({GlobalExceptionHandler.class, GlobalExceptionHandlerTest.ThrowingController.class})
class GlobalExceptionHandlerTest {

    @RestController
    static class ThrowingController {

        @GetMapping("/test/conflict")
        String conflict() {
            throw BusinessException.conflict("Phòng đã có hợp đồng");
        }

        @GetMapping("/test/unexpected")
        String unexpected() {
            throw new IllegalStateException("secret");
        }
    }

    @Autowired
    MockMvc mockMvc;

    @Test
    void businessConflictReturns409WithMessage() throws Exception {
        mockMvc.perform(get("/test/conflict"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Phòng đã có hợp đồng"));
    }

    @Test
    void unexpectedErrorReturns500WithoutStackTrace() throws Exception {
        mockMvc.perform(get("/test/unexpected"))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.message").value("Đã có lỗi xảy ra, vui lòng thử lại"))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(content().string(not(containsString("secret"))));
    }
}
