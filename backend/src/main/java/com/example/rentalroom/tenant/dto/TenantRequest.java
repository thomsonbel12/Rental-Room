package com.example.rentalroom.tenant.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record TenantRequest(
        @NotBlank(message = "Họ tên không được trống")
        @Size(max = 100, message = "Họ tên tối đa 100 ký tự")
        String fullName,
        @NotBlank(message = "Số điện thoại không được trống")
        @Pattern(regexp = "^0\\d{9}$", message = "Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0")
        String phone,
        @Pattern(regexp = "^\\d{12}$", message = "CCCD phải gồm 12 chữ số")
        String idNumber,
        @Size(max = 100, message = "Quê quán tối đa 100 ký tự")
        String hometown,
        LocalDate temporaryResidenceUntil) {

    /** Without residence details (all optional). */
    public TenantRequest(String fullName, String phone, String idNumber) {
        this(fullName, phone, idNumber, null, null);
    }
}
