package com.example.rentalroom.document.dto;

import com.example.rentalroom.document.DocumentKind;
import java.time.LocalDateTime;

/** Metadata only — the stored file name and the owner stay on the server. */
public record DocumentResponse(Long id, DocumentKind kind, String originalName, String contentType, long sizeBytes,
        LocalDateTime uploadedAt) {
}
