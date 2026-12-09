package com.example.rentalroom.contract;

import java.time.LocalDate;

/** When a contract ran in a room; endDate null = still running. */
public record ContractSpan(Long roomId, LocalDate startDate, LocalDate endDate) {

    /** True when the contract covers at least one day of [first, last]. */
    public boolean overlaps(LocalDate first, LocalDate last) {
        return !startDate.isAfter(last) && (endDate == null || !endDate.isBefore(first));
    }
}