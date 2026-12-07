package com.example.rentalroom.settings;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.rentalroom.billing.FeeItem;
import com.example.rentalroom.common.GlobalExceptionHandler;
import com.example.rentalroom.settings.dto.BillingSettingsResponse;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@WebMvcTest(SettingsController.class)
@Import(GlobalExceptionHandler.class)
class SettingsControllerTest {

    @Autowired
    MockMvc mockMvc;

    @MockitoBean
    SettingsService settingsService;

    private ResultActions putSettings(String body) throws Exception {
        return mockMvc.perform(put("/api/settings/billing")
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }

    @Test
    void returnsSettings() throws Exception {
        when(settingsService.get()).thenReturn(
                new BillingSettingsResponse(3500, 20000, List.of(new FeeItem("Internet", 100000))));

        mockMvc.perform(get("/api/settings/billing"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.electricityPrice").value(3500))
                .andExpect(jsonPath("$.fixedFees[0].name").value("Internet"))
                .andExpect(jsonPath("$.fixedFees[0].amount").value(100000));
    }

    @Test
    void rejectsBlankFeeName() throws Exception {
        putSettings("{\"electricityPrice\":3500,\"waterPrice\":20000,"
                + "\"fixedFees\":[{\"name\":\" \",\"amount\":1000}]}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Tên phí không được trống"));
    }

    @Test
    void rejectsPriceAsString() throws Exception {
        putSettings("{\"electricityPrice\":\"3500đ\",\"waterPrice\":20000,\"fixedFees\":[]}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Dữ liệu gửi lên không hợp lệ"));
    }

    @Test
    void rejectsDecimalPrice() throws Exception {
        putSettings("{\"electricityPrice\":3500.5,\"waterPrice\":20000,\"fixedFees\":[]}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Dữ liệu gửi lên không hợp lệ"));
    }

    @Test
    void rejectsNegativePrice() throws Exception {
        putSettings("{\"electricityPrice\":-1,\"waterPrice\":20000,\"fixedFees\":[]}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Đơn giá điện không được âm"));
    }

    @Test
    void rejectsMissingFixedFees() throws Exception {
        putSettings("{\"electricityPrice\":3500,\"waterPrice\":20000}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Thiếu danh sách phí cố định"));
    }

    @Test
    void rejectsMoreThanTenFees() throws Exception {
        String fee = "{\"name\":\"Phí\",\"amount\":1000}";
        String fees = String.join(",", java.util.Collections.nCopies(11, fee));

        putSettings("{\"electricityPrice\":3500,\"waterPrice\":20000,\"fixedFees\":[" + fees + "]}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Tối đa 10 khoản phí cố định"));
    }
}
