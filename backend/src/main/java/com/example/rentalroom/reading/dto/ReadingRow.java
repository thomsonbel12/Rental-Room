package com.example.rentalroom.reading.dto;

/**
 * One room in the monthly reading sheet. electricity / water are null until entered.
 * readingId is the saved meter_reading row (null until saved) — meter photos hang off it;
 * photoCount is how many meter photos it has (0..2).
 */
public record ReadingRow(
        Long roomId,
        String roomCode,
        String tenantName,
        long previousElectricity,
        long previousWater,
        Long electricity,
        Long water,
        boolean locked,
        Long readingId,
        long photoCount) {
}
