package com.example.rentalroom.reading.dto;

import java.util.List;

public record SaveReadingResponse(ReadingRow row, List<String> warnings) {
}
