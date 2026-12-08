package com.example.rentalroom.resident;

import com.example.rentalroom.contract.ContractMember;
import com.example.rentalroom.contract.ContractMemberRepository;
import com.example.rentalroom.resident.dto.ResidentResponse;
import com.example.rentalroom.room.Room;
import com.example.rentalroom.tenant.Tenant;
import com.example.rentalroom.vehicle.TenantVehicleCount;
import com.example.rentalroom.vehicle.VehicleRepository;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * People living here now. "Living here" is the same as GET /api/contracts/living: a member row without a
 * move-out date under an ACTIVE contract (ContractMemberRepository.findAllCurrentLiving).
 */
@Service
public class ResidentService {

    private final ContractMemberRepository memberRepository;
    private final VehicleRepository vehicleRepository;

    public ResidentService(ContractMemberRepository memberRepository, VehicleRepository vehicleRepository) {
        this.memberRepository = memberRepository;
        this.vehicleRepository = vehicleRepository;
    }

    /** Sorted by room code, then name. Two queries in total: the residents, then their vehicle counts. */
    @Transactional(readOnly = true)
    public List<ResidentResponse> list() {
        List<ContractMember> living = memberRepository.findAllCurrentLiving();
        if (living.isEmpty()) {
            return List.of();
        }
        List<Long> tenantIds = living.stream().map(m -> m.getTenant().getId()).toList();
        Map<Long, Long> vehicleCounts = new HashMap<>();
        for (TenantVehicleCount row : vehicleRepository.countByTenantIds(tenantIds)) {
            vehicleCounts.put(row.tenantId(), row.count());
        }
        return living.stream()
                .map(m -> toResponse(m, vehicleCounts.getOrDefault(m.getTenant().getId(), 0L).intValue()))
                .toList();
    }

    private ResidentResponse toResponse(ContractMember member, int vehicleCount) {
        Tenant tenant = member.getTenant();
        Room room = member.getContract().getRoom();
        return new ResidentResponse(tenant.getId(), tenant.getFullName(), tenant.getPhone(), room.getId(),
                room.getCode(), member.getContract().getId(), member.getRole(), member.getMoveInDate(),
                tenant.getTemporaryResidenceUntil(), vehicleCount);
    }
}
