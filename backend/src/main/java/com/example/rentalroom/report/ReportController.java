package com.example.rentalroom.report;

import com.example.rentalroom.report.dto.YearlyReportResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/reports")
public class ReportController {

    private final ReportService reportService;

    public ReportController(ReportService reportService) {
        this.reportService = reportService;
    }

    /** Money and occupancy of each month of the year, and invoices per room (year 2000..2100). */
    @GetMapping("/yearly")
    public YearlyReportResponse yearly(@RequestParam int year) {
        return reportService.yearly(year);
    }
}
