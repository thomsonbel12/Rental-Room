package com.example.rentalroom.common;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.time.YearMonth;
import org.junit.jupiter.api.Test;

class YearMonthConverterTest {

    private final YearMonthConverter converter = new YearMonthConverter();

    @Test
    void roundTrip() {
        assertEquals("2026-12", converter.convertToDatabaseColumn(YearMonth.of(2026, 12)));
        assertEquals(YearMonth.of(2026, 12), converter.convertToEntityAttribute("2026-12"));
        assertNull(converter.convertToDatabaseColumn(null));
        assertNull(converter.convertToEntityAttribute(null));
    }
}
