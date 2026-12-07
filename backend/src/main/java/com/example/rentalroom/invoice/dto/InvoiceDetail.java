package com.example.rentalroom.invoice.dto;

import com.example.rentalroom.invoice.InvoiceStatus;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.List;

public record InvoiceDetail(Long id, String roomCode, String tenantName, YearMonth period,
        long electricityOld, long electricityNew, long waterOld, long waterNew,
        List<InvoiceLineResponse> lines, long total, InvoiceStatus status, LocalDateTime paidAt) {
}
