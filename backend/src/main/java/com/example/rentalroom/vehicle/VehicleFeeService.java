package com.example.rentalroom.vehicle;

import com.example.rentalroom.billing.FeeItem;
import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.contract.ContractMember;
import com.example.rentalroom.contract.ContractMemberRepository;
import com.example.rentalroom.room.RoomRepository;
import com.example.rentalroom.tenant.Tenant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Parking fees of the vehicles to put on a room's invoice for one month. The invoice and the estimate on the
 * room page both use this, so they never disagree.
 *
 * Each vehicle is charged once a month, in the room of its owner's stay with the earliest move-in date among
 * the stays touching that month (= the room they lived in on day 1, or the first room they moved into).
 */
@Service
public class VehicleFeeService {

    /**
     * Which stay "wins" the month: earliest move-in; on a tie the one still going on (no move-out date),
     * then the later move-out date, then the lower id.
     */
    private static final Comparator<ContractMember> BILLED_STAY = Comparator
            .comparing(ContractMember::getMoveInDate)
            .thenComparing(ContractMember::getMoveOutDate, Comparator.nullsFirst(Comparator.reverseOrder()))
            .thenComparing(ContractMember::getId);

    private final RoomRepository roomRepository;
    private final ContractMemberRepository memberRepository;
    private final VehicleRepository vehicleRepository;

    public VehicleFeeService(RoomRepository roomRepository, ContractMemberRepository memberRepository,
            VehicleRepository vehicleRepository) {
        this.roomRepository = roomRepository;
        this.memberRepository = memberRepository;
        this.vehicleRepository = vehicleRepository;
    }

    /** For the API (estimate on the room page): 404 when the room does not exist. */
    @Transactional(readOnly = true)
    public List<FeeItem> list(Long roomId, YearMonth period) {
        if (!roomRepository.existsById(roomId)) {
            throw BusinessException.notFound("Không tìm thấy phòng");
        }
        return feesFor(roomId, period);
    }

    /**
     * No room check and never throws: used while generating invoices, where an exception from this bean would
     * mark the shared transaction rollback-only. Sorted by owner name, then by vehicle (order added).
     */
    @Transactional(readOnly = true)
    public List<FeeItem> feesFor(Long roomId, YearMonth period) {
        LocalDate start = period.atDay(1);
        LocalDate end = period.atEndOfMonth();

        // Everyone who lived in the room at some point of the month, each once.
        Map<Long, Tenant> people = new LinkedHashMap<>();
        for (ContractMember stay : memberRepository.findOverlappingInRoom(roomId, start, end)) {
            people.putIfAbsent(stay.getTenant().getId(), stay.getTenant());
        }

        List<Tenant> billedHere = people.values().stream()
                .filter(person -> roomId.equals(billedRoomId(person.getId(), start, end)))
                .sorted(Comparator.comparing(Tenant::getFullName).thenComparing(Tenant::getId))
                .toList();

        List<FeeItem> fees = new ArrayList<>();
        for (Tenant person : billedHere) {
            for (Vehicle vehicle : vehicleRepository.findAllByTenantIdOrderByIdAsc(person.getId())) {
                if (vehicle.getMonthlyFee() > 0) {
                    fees.add(new FeeItem(describe(vehicle), vehicle.getMonthlyFee()));
                }
            }
        }
        return fees;
    }

    /** The room whose invoice carries this person's vehicles for the month. */
    private Long billedRoomId(Long tenantId, LocalDate start, LocalDate end) {
        return memberRepository.findOverlapping(tenantId, start, end).stream()
                .min(BILLED_STAY)
                .map(stay -> stay.getContract().getRoom().getId())
                .orElse(null);
    }

    /** "Gửi xe máy 59X1-123.45"; without a plate just "Gửi xe đạp". */
    static String describe(Vehicle vehicle) {
        String label = switch (vehicle.getType()) {
            case MOTORBIKE -> "xe máy";
            case BICYCLE -> "xe đạp";
            case CAR -> "ô tô";
            case OTHER -> "xe";
        };
        return "Gửi " + label + (vehicle.getPlate() != null ? " " + vehicle.getPlate() : "");
    }
}
