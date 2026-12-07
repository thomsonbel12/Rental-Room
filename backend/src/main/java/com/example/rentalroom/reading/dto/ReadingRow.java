package com.example.rentalroom.reading.dto;

/** One room in the monthly reading sheet. electricity / water are null until entered. */
public record ReadingRow(
        Long roomId,
        String roomCode,
        String tenantName,
        long previousElectricity,
        long previousWater,
        Long electricity,
        Long water,
        boolean locked) {
}
