package com.example.rentalroom.settings;

import com.example.rentalroom.settings.dto.BillingSettingsRequest;
import com.example.rentalroom.settings.dto.BillingSettingsResponse;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/settings/billing")
public class SettingsController {

    private final SettingsService settingsService;

    public SettingsController(SettingsService settingsService) {
        this.settingsService = settingsService;
    }

    @GetMapping
    public BillingSettingsResponse get() {
        return settingsService.get();
    }

    @PutMapping
    public BillingSettingsResponse update(@Valid @RequestBody BillingSettingsRequest request) {
        return settingsService.update(request);
    }
}
