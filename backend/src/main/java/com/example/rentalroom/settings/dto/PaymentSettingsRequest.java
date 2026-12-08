package com.example.rentalroom.settings.dto;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Bank transfer info; every field is optional (null or blank = not set).
 * PUT replaces all three fields: a field left out of the body is cleared.
 */
public record PaymentSettingsRequest(
        @Size(max = 100, message = "Tên ngân hàng tối đa 100 ký tự")
        @Pattern(regexp = "\\P{Cntrl}*", message = "Tên ngân hàng không được chứa ký tự điều khiển")
        String bankName,

        @Size(max = 30, message = "Số tài khoản tối đa 30 ký tự")
        @Pattern(regexp = "[0-9 ]*", message = "Số tài khoản chỉ gồm chữ số và khoảng trắng")
        String bankAccountNumber,

        @Size(max = 100, message = "Tên chủ tài khoản tối đa 100 ký tự")
        @Pattern(regexp = "\\P{Cntrl}*", message = "Tên chủ tài khoản không được chứa ký tự điều khiển")
        String bankAccountHolder) {
}
