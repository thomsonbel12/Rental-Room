package com.example.rentalroom.vehicle;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.contract.ContractMember;
import com.example.rentalroom.contract.ContractMemberRepository;
import com.example.rentalroom.room.Room;
import com.example.rentalroom.tenant.Tenant;
import com.example.rentalroom.tenant.TenantRepository;
import com.example.rentalroom.vehicle.dto.CurrentVehicleResponse;
import com.example.rentalroom.vehicle.dto.VehicleRequest;
import com.example.rentalroom.vehicle.dto.VehicleResponse;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Vehicles of each tenant, each with its own monthly parking fee. */
@Service
public class VehicleService {

    private final TenantRepository tenantRepository;
    private final VehicleRepository vehicleRepository;
    private final ContractMemberRepository memberRepository;

    public VehicleService(TenantRepository tenantRepository, VehicleRepository vehicleRepository,
            ContractMemberRepository memberRepository) {
        this.tenantRepository = tenantRepository;
        this.vehicleRepository = vehicleRepository;
        this.memberRepository = memberRepository;
    }

    /** Vehicles of the tenant in the order they were added. */
    @Transactional(readOnly = true)
    public List<VehicleResponse> list(Long tenantId) {
        requireTenant(tenantId);
        return vehicleRepository.findAllByTenantIdOrderByIdAsc(tenantId).stream().map(this::toResponse).toList();
    }

    /**
     * Vehicles of everyone living here now (same "living" as GET /api/contracts/living), free ones included.
     * Sorted by room code, then owner (name, id), then vehicle id. Two queries: the residents, then their vehicles.
     */
    @Transactional(readOnly = true)
    public List<CurrentVehicleResponse> listCurrent() {
        // Already sorted by room code, name, person id; the position in this list orders the owners.
        Map<Long, ContractMember> stayByTenant = new LinkedHashMap<>();
        for (ContractMember stay : memberRepository.findAllCurrentLiving()) {
            stayByTenant.putIfAbsent(stay.getTenant().getId(), stay);
        }
        if (stayByTenant.isEmpty()) {
            return List.of();
        }
        Map<Long, Integer> ownerOrder = new HashMap<>();
        for (Long tenantId : stayByTenant.keySet()) {
            ownerOrder.put(tenantId, ownerOrder.size());
        }
        return vehicleRepository.findAllByTenantIdInOrderByIdAsc(stayByTenant.keySet()).stream()
                .sorted(Comparator.comparing((Vehicle v) -> ownerOrder.get(v.getTenantId()))
                        .thenComparing(Vehicle::getId))
                .map(v -> toCurrentResponse(v, stayByTenant.get(v.getTenantId())))
                .toList();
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

    private CurrentVehicleResponse toCurrentResponse(Vehicle vehicle, ContractMember ownerStay) {
        Tenant owner = ownerStay.getTenant();
        Room room = ownerStay.getContract().getRoom();
        return new CurrentVehicleResponse(vehicle.getId(), vehicle.getType(), vehicle.getPlate(),
                vehicle.getMonthlyFee(), vehicle.getNote(), owner.getId(), owner.getFullName(), room.getId(),
                room.getCode());
    }
}
