package com.example.rentalroom.vehicle;

import com.example.rentalroom.billing.FeeItem;
import com.example.rentalroom.vehicle.dto.CurrentVehicleResponse;
import com.example.rentalroom.vehicle.dto.VehicleRequest;
import com.example.rentalroom.vehicle.dto.VehicleResponse;
import jakarta.validation.Valid;
import java.time.YearMonth;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class VehicleController {

    private final VehicleService vehicleService;
    private final VehicleFeeService vehicleFeeService;

    public VehicleController(VehicleService vehicleService, VehicleFeeService vehicleFeeService) {
        this.vehicleService = vehicleService;
        this.vehicleFeeService = vehicleFeeService;
    }

    @GetMapping("/api/tenants/{tenantId}/vehicles")
    public List<VehicleResponse> list(@PathVariable Long tenantId) {
        return vehicleService.list(tenantId);
    }

    @PostMapping("/api/tenants/{tenantId}/vehicles")
    @ResponseStatus(HttpStatus.CREATED)
    public VehicleResponse create(@PathVariable Long tenantId, @Valid @RequestBody VehicleRequest request) {
        return vehicleService.create(tenantId, request);
    }

    /** Vehicles of everyone living here now, with owner and room. */
    @GetMapping("/api/vehicles/current")
    public List<CurrentVehicleResponse> listCurrent() {
        return vehicleService.listCurrent();
    }

    @PutMapping("/api/vehicles/{id}")
    public VehicleResponse update(@PathVariable Long id, @Valid @RequestBody VehicleRequest request) {
        return vehicleService.update(id, request);
    }

    @DeleteMapping("/api/vehicles/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        vehicleService.delete(id);
    }

    /** Vehicle fees the room's invoice of that month will carry (for the estimate on the room page). */
    @GetMapping("/api/rooms/{roomId}/vehicle-fees")
    public List<FeeItem> vehicleFees(@PathVariable Long roomId,
            @RequestParam @DateTimeFormat(pattern = "yyyy-MM") YearMonth period) {
        return vehicleFeeService.list(roomId, period);
    }
}
