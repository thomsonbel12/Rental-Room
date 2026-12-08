package com.example.rentalroom.vehicle;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.tenant.TenantRepository;
import com.example.rentalroom.vehicle.dto.VehicleRequest;
import com.example.rentalroom.vehicle.dto.VehicleResponse;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Vehicles of each tenant, each with its own monthly parking fee. */
@Service
public class VehicleService {

    private final TenantRepository tenantRepository;
    private final VehicleRepository vehicleRepository;

    public VehicleService(TenantRepository tenantRepository, VehicleRepository vehicleRepository) {
        this.tenantRepository = tenantRepository;
        this.vehicleRepository = vehicleRepository;
    }

    /** Vehicles of the tenant in the order they were added. */
    @Transactional(readOnly = true)
    public List<VehicleResponse> list(Long tenantId) {
        requireTenant(tenantId);
        return vehicleRepository.findAllByTenantIdOrderByIdAsc(tenantId).stream().map(this::toResponse).toList();
    }

    @Transactional
    public VehicleResponse create(Long tenantId, VehicleRequest request) {
        requireTenant(tenantId);
        Vehicle vehicle = new Vehicle(tenantId, request.type(), normalizePlate(request.plate()),
                request.monthlyFee(), blankToNull(request.note()));
        return toResponse(vehicleRepository.save(vehicle));
    }

    @Transactional
    public VehicleResponse update(Long id, VehicleRequest request) {
        Vehicle vehicle = getEntity(id);
        vehicle.update(request.type(), normalizePlate(request.plate()), request.monthlyFee(),
                blankToNull(request.note()));
        return toResponse(vehicle);
    }

    @Transactional
    public void delete(Long id) {
        vehicleRepository.delete(getEntity(id));
    }

    private Vehicle getEntity(Long id) {
        return vehicleRepository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("Không tìm thấy xe"));
    }

    private void requireTenant(Long tenantId) {
        if (!tenantRepository.existsById(tenantId)) {
            throw BusinessException.notFound("Không tìm thấy người thuê");
        }
    }

    /** Plates are stored in uppercase like names; blank means no plate. */
    private static String normalizePlate(String plate) {
        String trimmed = blankToNull(plate);
        return trimmed == null ? null : trimmed.toUpperCase(Locale.ROOT);
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private VehicleResponse toResponse(Vehicle vehicle) {
        return new VehicleResponse(vehicle.getId(), vehicle.getTenantId(), vehicle.getType(), vehicle.getPlate(),
                vehicle.getMonthlyFee(), vehicle.getNote());
    }
}
