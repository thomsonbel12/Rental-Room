package com.example.rentalroom.contract;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.contract.dto.ContractResponse;
import com.example.rentalroom.contract.dto.CreateContractRequest;
import com.example.rentalroom.contract.dto.EndContractRequest;
import com.example.rentalroom.contract.dto.OccupantResponse;
import com.example.rentalroom.room.Room;
import com.example.rentalroom.room.RoomService;
import com.example.rentalroom.tenant.Tenant;
import com.example.rentalroom.tenant.TenantService;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ContractService {

    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final ContractRepository contractRepository;
    private final RoomService roomService;
    private final TenantService tenantService;
    private final Clock clock;

    public ContractService(ContractRepository contractRepository, RoomService roomService,
            TenantService tenantService, Clock clock) {
        this.contractRepository = contractRepository;
        this.roomService = roomService;
        this.tenantService = tenantService;
        this.clock = clock;
    }

    /** All contracts, newest start date first; filtered by status when given. */
    @Transactional(readOnly = true)
    public List<ContractResponse> findAll(ContractStatus statusOrNull) {
        List<Contract> contracts = statusOrNull == null
                ? contractRepository.findAllByOrderByStartDateDescIdDesc()
                : contractRepository.findAllByStatusOrderByStartDateDescIdDesc(statusOrNull);
        return contracts.stream().map(this::toResponse).toList();
    }

    @Transactional
    public ContractResponse create(CreateContractRequest request) {
        Room room = roomService.getEntity(request.roomId());
        Tenant tenant = tenantService.getEntity(request.tenantId());
        // Friendly message; the UNIQUE constraint on active_room_id is the real guard against races.
        if (contractRepository.existsByActiveRoomId(room.getId())) {
            throw BusinessException.conflict("Phòng " + room.getCode() + " đang có hợp đồng hiệu lực");
        }
        LocalDate latestEndDate = contractRepository.findLatestEndDate(room.getId());
        if (latestEndDate != null && !request.startDate().isAfter(latestEndDate)) {
            throw BusinessException.conflict("Ngày bắt đầu phải sau ngày kết thúc hợp đồng trước của phòng "
                    + room.getCode() + " (" + latestEndDate.format(DATE_FORMAT) + ")");
        }
        if (request.expectedEndDate() != null && !request.expectedEndDate().isAfter(request.startDate())) {
            throw BusinessException.badRequest("Ngày hết hạn dự kiến phải sau ngày bắt đầu");
        }
        List<Tenant> occupants = loadOccupants(tenant, request.occupantIds());
        long monthlyRent = request.monthlyRent() != null ? request.monthlyRent() : room.getMonthlyRent();
        Contract contract = new Contract(room, tenant, request.startDate(), monthlyRent,
                request.deposit(), request.startElectricity(), request.startWater(), request.expectedEndDate());
        contract.addOccupants(occupants);
        return toResponse(contractRepository.save(contract));
    }

    @Transactional
    public ContractResponse end(Long id, EndContractRequest request) {
        Contract contract = contractRepository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("Không tìm thấy hợp đồng"));
        if (contract.getStatus() == ContractStatus.ENDED) {
            throw BusinessException.conflict("Hợp đồng đã kết thúc");
        }
        if (request.endDate().isBefore(contract.getStartDate())) {
            throw BusinessException.badRequest("Ngày kết thúc phải sau hoặc bằng ngày bắt đầu");
        }
        if (request.endDate().isAfter(LocalDate.now(clock))) {
            throw BusinessException.badRequest("Ngày kết thúc không được ở tương lai");
        }
        contract.end(request.endDate());
        return toResponse(contract);
    }

    /** Contracts of the room that overlap any day of the given month. Used by billing. */
    @Transactional(readOnly = true)
    public List<Contract> findOverlapping(Long roomId, YearMonth period) {
        return contractRepository.findOverlapping(roomId, period.atEndOfMonth(), period.atDay(1));
    }

    /**
     * Co-occupants: not the named tenant, each once, and not living under another ACTIVE contract
     * (as tenant or occupant). The named tenant may still rent several rooms, as before.
     */
    private List<Tenant> loadOccupants(Tenant tenant, List<Long> occupantIds) {
        if (occupantIds == null || occupantIds.isEmpty()) {
            return List.of();
        }
        Set<Long> seen = new HashSet<>();
        List<Tenant> occupants = new ArrayList<>();
        for (Long id : occupantIds) {
            if (id.equals(tenant.getId())) {
                throw BusinessException.badRequest("Người đứng tên hợp đồng không cần chọn lại ở mục người ở cùng");
            }
            if (!seen.add(id)) {
                throw BusinessException.badRequest("Mỗi người ở cùng chỉ chọn một lần");
            }
            Tenant occupant = tenantService.getEntity(id);
            List<Contract> living = contractRepository.findActiveLivingIn(id);
            if (!living.isEmpty()) {
                throw BusinessException.conflict(occupant.getFullName() + " đang ở phòng "
                        + living.get(0).getRoom().getCode() + " (hợp đồng còn hiệu lực)");
            }
            occupants.add(occupant);
        }
        return occupants;
    }

    private ContractResponse toResponse(Contract contract) {
        Room room = contract.getRoom();
        Tenant tenant = contract.getTenant();
        return new ContractResponse(contract.getId(), room.getId(), room.getCode(), tenant.getId(),
                tenant.getFullName(), contract.getStartDate(), contract.getEndDate(), contract.getMonthlyRent(),
                contract.getDeposit(), contract.getStartElectricity(), contract.getStartWater(),
                contract.getStatus(), contract.getExpectedEndDate(),
                contract.getOccupants().stream()
                        .map(o -> new OccupantResponse(o.getId(), o.getFullName()))
                        .toList());
    }
}
