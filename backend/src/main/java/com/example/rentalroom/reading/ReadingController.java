package com.example.rentalroom.reading;

import com.example.rentalroom.reading.dto.ReadingRow;
import com.example.rentalroom.reading.dto.SaveReadingRequest;
import com.example.rentalroom.reading.dto.SaveReadingResponse;
import jakarta.validation.Valid;
import java.time.YearMonth;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/readings")
public class ReadingController {

    private final ReadingService readingService;

    public ReadingController(ReadingService readingService) {
        this.readingService = readingService;
    }

    @GetMapping
    public List<ReadingRow> list(@RequestParam @DateTimeFormat(pattern = "yyyy-MM") YearMonth period) {
        return readingService.listForPeriod(period);
    }

    @PutMapping("/{roomId}/{period}")
    public SaveReadingResponse save(@PathVariable Long roomId,
            @PathVariable @DateTimeFormat(pattern = "yyyy-MM") YearMonth period,
            @Valid @RequestBody SaveReadingRequest request) {
        return readingService.save(roomId, period, request);
    }
}
