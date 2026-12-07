package com.example.rentalroom.reading;

/** The meter values a new reading is compared with. */
public record PreviousReading(long electricity, long water) {
}
