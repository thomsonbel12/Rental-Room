package com.example.rentalroom.report.dto;

import java.util.List;

/** GET /api/reports/yearly: always twelve months, every current room (ordered by code), and the year's totals. */
public record YearlyReportResponse(int year, List<MonthReport> months, List<RoomReport> rooms, YearTotals totals) {
}