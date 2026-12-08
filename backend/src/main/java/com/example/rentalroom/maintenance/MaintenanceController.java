package com.example.rentalroom.maintenance;

import com.example.rentalroom.maintenance.dto.CompleteMaintenanceRequest;
import com.example.rentalroom.maintenance.dto.CreateMaintenanceRequest;
import com.example.rentalroom.maintenance.dto.MaintenanceResponse;
import com.example.rentalroom.maintenance.dto.UpdateMaintenanceRequest;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/maintenance")
public class MaintenanceController {

    private final MaintenanceService maintenanceService;

    public MaintenanceController(MaintenanceService maintenanceService) {
        this.maintenanceService = maintenanceService;
    }

    @GetMapping
    public List<MaintenanceResponse> list(@RequestParam(required = false) MaintenanceStatus status,
            @RequestParam(required = false) Long roomId) {
        return maintenanceService.list(status, roomId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public MaintenanceResponse create(@Valid @RequestBody CreateMaintenanceRequest request) {
        return maintenanceService.create(request);
    }

    @PutMapping("/{id}")
    public MaintenanceResponse update(@PathVariable Long id, @Valid @RequestBody UpdateMaintenanceRequest request) {
        return maintenanceService.update(id, request);
    }

    @PostMapping("/{id}/complete")
    public MaintenanceResponse complete(@PathVariable Long id,
            @Valid @RequestBody CompleteMaintenanceRequest request) {
        return maintenanceService.complete(id, request);
    }

    @PostMapping("/{id}/reopen")
    public MaintenanceResponse reopen(@PathVariable Long id) {
        return maintenanceService.reopen(id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        maintenanceService.delete(id);
    }
}
