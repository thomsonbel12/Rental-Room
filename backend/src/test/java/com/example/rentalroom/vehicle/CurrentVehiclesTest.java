package com.example.rentalroom.vehicle;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;

import com.example.rentalroom.contract.ContractService;
import com.example.rentalroom.contract.dto.AddMemberRequest;
import com.example.rentalroom.contract.dto.ContractResponse;
import com.example.rentalroom.contract.dto.CreateContractRequest;
import com.example.rentalroom.contract.dto.EndContractRequest;
import com.example.rentalroom.contract.dto.MoveOutRequest;
import com.example.rentalroom.room.RoomService;
import com.example.rentalroom.room.dto.RoomRequest;
import com.example.rentalroom.tenant.TenantService;
import com.example.rentalroom.tenant.dto.TenantRequest;
import com.example.rentalroom.vehicle.dto.CurrentVehicleResponse;
import com.example.rentalroom.vehicle.dto.VehicleRequest;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

/** Vehicles of the people living here now (same "living" as GET /api/contracts/living): real services + H2. */
@SpringBootTest
@Transactional
class CurrentVehiclesTest {

    private static final LocalDate JAN_1 = LocalDate.of(2026, 1, 1);
    private static final LocalDate FEB_1 = LocalDate.of(2026, 2, 1);

    @Autowired
    VehicleService vehicleService;

    @Autowired
    ContractService contractService;

    @Autowired
    RoomService roomService;

    @Autowired
    TenantService tenantService;

    /** Owners created by the test, so rows other tests may have left in the shared database are ignored. */
    private final Set<Long> mine = new HashSet<>();

    private Long room(String code) {
        return roomService.create(new RoomRequest(code, 2_000_000, null)).id();
    }

    private Long tenant(String name) {
        Long id = tenantService.create(new TenantRequest(name, "0901234567", null)).id();
        mine.add(id);
        return id;
    }

    private ContractResponse contract(Long roomId, Long holderId, LocalDate start) {
        return contractService.create(new CreateContractRequest(roomId, holderId, start, null, 0, 0, 0));
    }

    private ContractResponse addMember(ContractResponse contract, Long tenantId, LocalDate moveIn) {
        return contractService.addMember(contract.id(), new AddMemberRequest(tenantId, moveIn));
    }

    private Long vehicle(Long tenantId, VehicleType type, String plate, long fee, String note) {
        return vehicleService.create(tenantId, new VehicleRequest(type, plate, fee, note)).id();
    }

    private List<CurrentVehicleResponse> current() {
        return vehicleService.listCurrent().stream().filter(v -> mine.contains(v.tenantId())).toList();
    }

    @Test
    void listsVehicleWithOwnerAndRoom() {
        Long p101 = room("P101");
        Long an = tenant("An");
        contract(p101, an, JAN_1);
        Long id = vehicle(an, VehicleType.MOTORBIKE, "59x1-123.45", 100_000, "Xe đỏ");

        assertThat(current()).containsExactly(new CurrentVehicleResponse(id, VehicleType.MOTORBIKE, "59X1-123.45",
                100_000, "Xe đỏ", an, "AN", p101, "P101"));
    }

    @Test
    void freeVehiclesAreListedToo() {
        Long p101 = room("P101");
        Long an = tenant("An");
        contract(p101, an, JAN_1);
        Long free = vehicle(an, VehicleType.BICYCLE, null, 0, null);

        assertThat(current()).extracting(CurrentVehicleResponse::id, CurrentVehicleResponse::monthlyFee)
                .containsExactly(tuple(free, 0L));
    }

    @Test
    void vehiclesOfPeopleNotLivingHereAreNotListed() {
        Long p101 = room("P101");
        Long p102 = room("P102");
        Long an = tenant("An");
        Long binh = tenant("Bình");
        Long cuong = tenant("Cường");
        Long dung = tenant("Dũng");
        ContractResponse first = addMember(contract(p101, an, JAN_1), binh, JAN_1);
        Long binhRow = first.members().stream().filter(m -> m.tenantId().equals(binh)).findFirst()
                .orElseThrow().id();
        contractService.moveOut(first.id(), binhRow, new MoveOutRequest(FEB_1));
        ContractResponse ended = contract(p102, cuong, JAN_1);
        contractService.end(ended.id(), new EndContractRequest(FEB_1));
        Long anBike = vehicle(an, VehicleType.MOTORBIKE, "59X1-111.11", 100_000, null);
        vehicle(binh, VehicleType.MOTORBIKE, "59X1-222.22", 100_000, null); // moved out
        vehicle(cuong, VehicleType.MOTORBIKE, "59X1-333.33", 100_000, null); // contract ended
        vehicle(dung, VehicleType.MOTORBIKE, "59X1-444.44", 100_000, null); // never lived here

        assertThat(current()).extracting(CurrentVehicleResponse::id).containsExactly(anBike);
    }

    @Test
    void sortedByRoomCodeThenOwnerThenId() {
        Long p102 = room("P102");
        Long p101 = room("P101");
        Long binh = tenant("Bình");
        Long an = tenant("An");
        Long cuong = tenant("Cường");
        addMember(contract(p101, binh, JAN_1), an, JAN_1);
        contract(p102, cuong, JAN_1);
        Long c1 = vehicle(cuong, VehicleType.CAR, "51A-999.99", 1_000_000, null);
        Long b1 = vehicle(binh, VehicleType.MOTORBIKE, "59X1-222.22", 100_000, null);
        Long a1 = vehicle(an, VehicleType.MOTORBIKE, "59X1-111.11", 100_000, null);
        Long b2 = vehicle(binh, VehicleType.BICYCLE, null, 0, null);
        Long a2 = vehicle(an, VehicleType.OTHER, "XE ĐIỆN", 50_000, null);

        assertThat(current()).extracting(CurrentVehicleResponse::id).containsExactly(a1, a2, b1, b2, c1);
    }
}
