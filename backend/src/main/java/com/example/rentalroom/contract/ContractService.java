package com.example.rentalroom.contract;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.contract.dto.AddMemberRequest;
import com.example.rentalroom.contract.dto.ContractMemberResponse;
import com.example.rentalroom.contract.dto.ContractResponse;
import com.example.rentalroom.contract.dto.CreateContractRequest;
import com.example.rentalroom.contract.dto.DepositRefundRequest;
import com.example.rentalroom.contract.dto.EndContractRequest;
import com.example.rentalroom.contract.dto.LivingTenantResponse;
import com.example.rentalroom.contract.dto.MoveOutRequest;
import com.example.rentalroom.contract.dto.OccupantResponse;
import com.example.rentalroom.contract.dto.TransferRequest;
import com.example.rentalroom.contract.dto.UndoableChangeResponse;
import com.example.rentalroom.room.Room;
import com.example.rentalroom.room.RoomService;
import com.example.rentalroom.tenant.Tenant;
import com.example.rentalroom.tenant.TenantService;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ContractService {

    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    /** Members in the order they moved in; new (unsaved) rows keep their insertion order. */
    private static final Comparator<ContractMember> BY_MOVE_IN = Comparator
            .comparing(ContractMember::getMoveInDate)
            .thenComparing(ContractMember::getId, Comparator.nullsLast(Comparator.naturalOrder()));

    /** Same limit as the occupant list when creating a contract (CreateContractRequest). */
    private static final int MAX_OCCUPANTS = 10;

    private final ContractRepository contractRepository;
    private final ContractMemberRepository memberRepository;
    private final ContractMemberEventRepository eventRepository;
    private final RoomService roomService;
    private final TenantService tenantService;
    private final Clock clock;

    public ContractService(ContractRepository contractRepository, ContractMemberRepository memberRepository,
            ContractMemberEventRepository eventRepository, RoomService roomService, TenantService tenantService,
            Clock clock) {
        this.contractRepository = contractRepository;
        this.memberRepository = memberRepository;
        this.eventRepository = eventRepository;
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

    /** Everyone currently living under an ACTIVE contract, with their room. */
    @Transactional(readOnly = true)
    public List<LivingTenantResponse> living() {
        return memberRepository.findAllCurrentLiving().stream()
                .map(m -> new LivingTenantResponse(m.getTenant().getId(), m.getContract().getRoom().getCode()))
                .toList();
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
        checkCanMoveIn(tenant, request.startDate());
        List<Tenant> occupants = loadOccupants(tenant, request.occupantIds(), request.startDate());
        long monthlyRent = request.monthlyRent() != null ? request.monthlyRent() : room.getMonthlyRent();
        Contract contract = new Contract(room, tenant, request.startDate(), monthlyRent,
                request.deposit(), request.startElectricity(), request.startWater(), request.expectedEndDate());
        for (Tenant occupant : occupants) {
            contract.addMember(occupant, MemberRole.OCCUPANT, request.startDate());
        }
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
        // Ending moves everyone still here out on the end date, so it must not be before anyone's move-in;
        // nor before a recorded move-out (the stays would no longer make sense in order).
        LocalDate earliestEnd = contract.earliestEndDate();
        if (request.endDate().isBefore(earliestEnd)) {
            throw BusinessException.badRequest("Ngày kết thúc không được trước ngày " + earliestEnd.format(DATE_FORMAT)
                    + " (ngày vào/ra gần nhất của người ở)");
        }
        contract.end(request.endDate());
        return toResponse(contract);
    }

    /** A co-occupant moves in after the contract was created. */
    @Transactional
    public ContractResponse addMember(Long id, AddMemberRequest request) {
        Contract contract = getActive(id);
        Tenant tenant = tenantService.getEntity(request.tenantId());
        LocalDate moveIn = request.moveInDate();
        checkNotFuture(moveIn);
        if (moveIn.isBefore(contract.getStartDate())) {
            throw BusinessException.badRequest("Ngày vào phải từ ngày bắt đầu hợp đồng ("
                    + contract.getStartDate().format(DATE_FORMAT) + ")");
        }
        checkCanMoveIn(tenant, moveIn);
        long occupantCount = contract.currentMembers().stream()
                .filter(m -> m.getRole() == MemberRole.OCCUPANT)
                .count();
        if (occupantCount >= MAX_OCCUPANTS) {
            throw BusinessException.badRequest("Tối đa 10 người ở cùng");
        }
        // Saved right away so the event below can point at it.
        ContractMember member = memberRepository.save(contract.addMember(tenant, MemberRole.OCCUPANT, moveIn));
        eventRepository.save(new ContractMemberEvent(contract, MemberEventType.ADD, member, null, moveIn));
        return toResponse(contract);
    }

    /** A co-occupant moves out; the row stays, with its move-out date. The holder must transfer instead. */
    @Transactional
    public ContractResponse moveOut(Long id, Long memberId, MoveOutRequest request) {
        Contract contract = getActive(id);
        ContractMember member = getMember(contract, memberId);
        LocalDate moveOut = request.moveOutDate();
        checkNotFuture(moveOut);
        if (!member.isCurrent()) {
            throw BusinessException.conflict("Người này đã dọn đi");
        }
        if (member.getRole() == MemberRole.HOLDER) {
            throw BusinessException.badRequest("Người đứng tên không dọn đi trực tiếp, hãy chuyển giao hợp đồng");
        }
        if (moveOut.isBefore(member.getMoveInDate())) {
            throw BusinessException.badRequest("Ngày dọn đi phải từ ngày vào ("
                    + member.getMoveInDate().format(DATE_FORMAT) + ")");
        }
        member.moveOut(moveOut);
        eventRepository.save(new ContractMemberEvent(contract, MemberEventType.MOVE_OUT, member, null, moveOut));
        return toResponse(contract);
    }

    /**
     * The holder moves out and a co-occupant living here takes over the contract (deposit, rent and all).
     * The old HOLDER row keeps its role and gets the move-out date; the receiver's row becomes HOLDER.
     */
    @Transactional
    public ContractResponse transfer(Long id, TransferRequest request) {
        Contract contract = getActive(id);
        ContractMember receiver = getMember(contract, request.memberId());
        LocalDate date = request.date();
        checkNotFuture(date);
        if (!receiver.isCurrent() || receiver.getRole() != MemberRole.OCCUPANT) {
            throw BusinessException.badRequest("Người nhận phải đang ở cùng trong phòng");
        }
        ContractMember holder = contract.currentMembers().stream()
                .filter(m -> m.getRole() == MemberRole.HOLDER)
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("Active contract " + id + " has no current holder"));
        if (date.isBefore(holder.getMoveInDate()) || date.isBefore(receiver.getMoveInDate())) {
            throw BusinessException.badRequest("Ngày chuyển giao phải từ ngày vào của cả hai người");
        }
        holder.moveOut(date);
        receiver.setRole(MemberRole.HOLDER);
        contract.changeHolder(receiver.getTenant());
        eventRepository.save(new ContractMemberEvent(contract, MemberEventType.TRANSFER, receiver, holder, date));
        return toResponse(contract);
    }

    /** Undoes the contract's latest member change, then forgets it (so the one before can be undone next). */
    @Transactional
    public ContractResponse undo(Long id) {
        Contract contract = getActive(id);
        ContractMemberEvent event = eventRepository.findFirstByContractIdOrderByIdDesc(id)
                .orElseThrow(() -> BusinessException.conflict("Không có thay đổi nào để hoàn tác"));
        ContractMember member = event.getMember();
        switch (event.getType()) {
            case ADD -> {
                eventRepository.delete(event);
                contract.removeMember(member);
            }
            case MOVE_OUT -> {
                checkCanComeBack(member);
                eventRepository.delete(event);
                member.clearMoveOut();
            }
            case TRANSFER -> {
                ContractMember previousHolder = event.getPreviousHolder();
                checkCanComeBack(previousHolder);
                eventRepository.delete(event);
                previousHolder.clearMoveOut();
                member.setRole(MemberRole.OCCUPANT);
                contract.changeHolder(previousHolder.getTenant());
            }
        }
        return toResponse(contract);
    }

    /** Marks an ENDED contract's deposit as given back to someone who lived here under it. */
    @Transactional
    public ContractResponse markDepositRefunded(Long id, DepositRefundRequest request) {
        Contract contract = getEnded(id);
        LocalDate date = request.date();
        boolean wasMember = contract.getMembers().stream()
                .anyMatch(m -> m.getTenant().getId().equals(request.tenantId()));
        if (!wasMember) {
            throw BusinessException.badRequest("Người nhận cọc phải là người từng ở trong hợp đồng");
        }
        if (date.isBefore(contract.getStartDate())) {
            throw BusinessException.badRequest("Ngày trả cọc phải từ ngày bắt đầu hợp đồng");
        }
        checkNotFuture(date);
        contract.markDepositRefunded(tenantService.getEntity(request.tenantId()), date);
        return toResponse(contract);
    }

    /** Removes the deposit-refund mark of an ENDED contract (e.g. it was marked by mistake). */
    @Transactional
    public ContractResponse clearDepositRefund(Long id) {
        Contract contract = getEnded(id);
        contract.clearDepositRefund();
        return toResponse(contract);
    }

    /** Contracts of the room that overlap any day of the given month. Used by billing. */
    @Transactional(readOnly = true)
    public List<Contract> findOverlapping(Long roomId, YearMonth period) {
        return contractRepository.findOverlapping(roomId, period.atEndOfMonth(), period.atDay(1));
    }

    /** Co-occupants: not the named tenant, each once, and each allowed to move in (see checkCanMoveIn). */
    private List<Tenant> loadOccupants(Tenant tenant, List<Long> occupantIds, LocalDate moveIn) {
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
            checkCanMoveIn(occupant, moveIn);
            occupants.add(occupant);
        }
        return occupants;
    }

    /**
     * A person may move in only if they are not living under any ACTIVE contract (one person, one room)
     * and the move-in date is not before the day they last moved out, so their stays never overlap.
     */
    private void checkCanMoveIn(Tenant person, LocalDate moveIn) {
        checkNotLivingElsewhere(person);
        memberRepository.findLatestMoveOut(person.getId()).ifPresent(latest -> {
            if (moveIn.isBefore(latest.getMoveOutDate())) {
                throw BusinessException.badRequest(person.getFullName() + " dọn khỏi phòng "
                        + latest.getContract().getRoom().getCode() + " ngày "
                        + latest.getMoveOutDate().format(DATE_FORMAT) + ", ngày vào phải từ ngày đó trở đi");
            }
        });
    }

    /**
     * 409 if the person is living under any ACTIVE contract. Used before someone (re)joins a contract;
     * when undoing a move-out the person is not current here, so this only finds other rooms.
     */
    private void checkNotLivingElsewhere(Tenant person) {
        List<ContractMember> living = memberRepository.findCurrentLivingIn(person.getId());
        if (!living.isEmpty()) {
            throw BusinessException.conflict(person.getFullName() + " đang ở phòng "
                    + living.get(0).getContract().getRoom().getCode() + " (hợp đồng còn hiệu lực)");
        }
    }

    /**
     * Before undoing a move-out (or a transfer, which moved the old holder out): the stay becomes open again
     * from its move-in date, so the person must not live in another room now (409) and must not have any
     * other stay that started on or after the move-out being undone (409) — the stays would overlap.
     */
    private void checkCanComeBack(ContractMember stay) {
        Tenant person = stay.getTenant();
        checkNotLivingElsewhere(person);
        memberRepository.findFirstOtherStayFrom(person.getId(), stay.getId(), stay.getMoveOutDate())
                .ifPresent(later -> {
                    throw BusinessException.conflict("Không hoàn tác được: " + person.getFullName() + " đã ở phòng "
                            + later.getContract().getRoom().getCode() + " từ ngày "
                            + later.getMoveInDate().format(DATE_FORMAT));
                });
    }

    private Contract getActive(Long id) {
        Contract contract = contractRepository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("Không tìm thấy hợp đồng"));
        if (contract.getStatus() == ContractStatus.ENDED) {
            throw BusinessException.conflict("Hợp đồng đã kết thúc");
        }
        return contract;
    }

    private Contract getEnded(Long id) {
        Contract contract = contractRepository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("Không tìm thấy hợp đồng"));
        if (contract.getStatus() == ContractStatus.ACTIVE) {
            throw BusinessException.conflict("Hợp đồng chưa kết thúc");
        }
        return contract;
    }

    /** A member row of this contract (404 if the id belongs to no member or to another contract). */
    private ContractMember getMember(Contract contract, Long memberId) {
        return contract.getMembers().stream()
                .filter(m -> m.getId().equals(memberId))
                .findFirst()
                .orElseThrow(() -> BusinessException.notFound("Không tìm thấy người ở"));
    }

    private void checkNotFuture(LocalDate date) {
        if (date.isAfter(LocalDate.now(clock))) {
            throw BusinessException.badRequest("Ngày không được ở tương lai");
        }
    }

    /** The latest member change of an ACTIVE contract; for a transfer the name is the receiver's. */
    private UndoableChangeResponse undoableChange(Contract contract) {
        if (contract.getStatus() != ContractStatus.ACTIVE || contract.getId() == null) {
            return null;
        }
        return eventRepository.findFirstByContractIdOrderByIdDesc(contract.getId())
                .map(e -> new UndoableChangeResponse(e.getType(), e.getMember().getTenant().getFullName(),
                        e.getHappenedOn()))
                .orElse(null);
    }

    private ContractResponse toResponse(Contract contract) {
        Room room = contract.getRoom();
        Tenant tenant = contract.getTenant();
        List<OccupantResponse> occupants = contract.currentMembers().stream()
                .filter(m -> m.getRole() == MemberRole.OCCUPANT)
                .map(m -> new OccupantResponse(m.getTenant().getId(), m.getTenant().getFullName()))
                .sorted(Comparator.comparing(OccupantResponse::fullName))
                .toList();
        List<ContractMemberResponse> members = contract.getMembers().stream()
                .sorted(BY_MOVE_IN)
                .map(m -> new ContractMemberResponse(m.getId(), m.getTenant().getId(), m.getTenant().getFullName(),
                        m.getRole(), m.getMoveInDate(), m.getMoveOutDate()))
                .toList();
        Tenant refundedTo = contract.getDepositRefundedTo();
        return new ContractResponse(contract.getId(), room.getId(), room.getCode(), tenant.getId(),
                tenant.getFullName(), contract.getStartDate(), contract.getEndDate(), contract.getMonthlyRent(),
                contract.getDeposit(), contract.getStartElectricity(), contract.getStartWater(),
                contract.getStatus(), contract.getExpectedEndDate(), occupants, members,
                undoableChange(contract),
                refundedTo == null ? null : refundedTo.getId(),
                refundedTo == null ? null : refundedTo.getFullName(),
                contract.getDepositRefundedDate(),
                contract.getStatus() == ContractStatus.ACTIVE ? contract.earliestEndDate() : null);
    }
}
