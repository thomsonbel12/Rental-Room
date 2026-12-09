package com.example.rentalroom.common;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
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

        @GetMapping("/test/needs-param")
        String needsParam(@RequestParam String name) {
            return name;
        }

        @GetMapping("/test/unexpected")
        String unexpected() {
            throw new IllegalStateException("secret");
        }

        @GetMapping("/test/bad-multipart")
        String badMultipart() {
            throw new org.springframework.web.multipart.MultipartException("Stream ended unexpectedly");
        }

        @GetMapping("/test/too-large")
        String tooLarge() {
            throw new org.springframework.web.multipart.MaxUploadSizeExceededException(5 * 1024 * 1024);
        }
    }

    @Test
    void brokenMultipartReturns400AndTooLargeStays413() throws Exception {
        mockMvc.perform(get("/test/bad-multipart"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Yêu cầu tải lên không hợp lệ"));
        mockMvc.perform(get("/test/too-large"))
                .andExpect(status().isContentTooLarge())
                .andExpect(jsonPath("$.message").value("Tệp quá lớn (tối đa 5 MB)"));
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

    @Test
    void unknownRouteReturns404() throws Exception {
        mockMvc.perform(get("/api/khong-ton-tai"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Không tìm thấy đường dẫn yêu cầu"));
    }

    @Test
    void wrongMethodReturns405() throws Exception {
        mockMvc.perform(post("/test/conflict"))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.message")
                        .value("Phương thức HTTP không được hỗ trợ cho đường dẫn này"));
    }

    @Test
    void missingRequestParamReturns400() throws Exception {
        mockMvc.perform(get("/test/needs-param"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Dữ liệu gửi lên không hợp lệ"));
    }
}
