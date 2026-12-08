package com.example.rentalroom.resident;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;

import com.example.rentalroom.contract.ContractService;
import com.example.rentalroom.contract.MemberRole;
import com.example.rentalroom.contract.dto.AddMemberRequest;
import com.example.rentalroom.contract.dto.ContractResponse;
import com.example.rentalroom.contract.dto.CreateContractRequest;
import com.example.rentalroom.contract.dto.EndContractRequest;
import com.example.rentalroom.contract.dto.MoveOutRequest;
import com.example.rentalroom.contract.dto.TransferRequest;
import com.example.rentalroom.resident.dto.ResidentResponse;
import com.example.rentalroom.room.RoomService;
import com.example.rentalroom.room.dto.RoomRequest;
import com.example.rentalroom.tenant.TenantService;
import com.example.rentalroom.tenant.dto.TenantRequest;
import com.example.rentalroom.vehicle.VehicleService;
import com.example.rentalroom.vehicle.VehicleType;
import com.example.rentalroom.vehicle.dto.VehicleRequest;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

/** "Living here" comes from real contract members over ACTIVE contracts: real services + H2, rolled back. */
@SpringBootTest
@Transactional
class ResidentServiceTest {

    private static final LocalDate JAN_1 = LocalDate.of(2026, 1, 1);
    private static final LocalDate FEB_1 = LocalDate.of(2026, 2, 1);

    @Autowired
    ResidentService residentService;

    @Autowired
    ContractService contractService;

    @Autowired
    RoomService roomService;

    @Autowired
    TenantService tenantService;

    @Autowired
    VehicleService vehicleService;

    /** Ids created by the test, so rows other tests may have left in the shared database are ignored. */
    private final Set<Long> mine = new HashSet<>();

    private Long room(String code) {
        return roomService.create(new RoomRequest(code, 2_000_000, null)).id();
    }

    private Long tenant(String name) {
        return tenant(name, null);
    }

    private Long tenant(String name, LocalDate temporaryResidenceUntil) {
        Long id = tenantService.create(
                new TenantRequest(name, "0901234567", null, null, temporaryResidenceUntil)).id();
        mine.add(id);
        return id;
    }

    private ContractResponse contract(Long roomId, Long holderId, LocalDate start) {
        return contractService.create(new CreateContractRequest(roomId, holderId, start, null, 0, 0, 0));
    }

    private ContractResponse addMember(ContractResponse contract, Long tenantId, LocalDate moveIn) {
        return contractService.addMember(contract.id(), new AddMemberRequest(tenantId, moveIn));
    }

    private void moveOut(ContractResponse contract, Long tenantId, LocalDate date) {
        Long memberId = contract.members().stream()
                .filter(m -> m.tenantId().equals(tenantId) && m.moveOutDate() == null)
                .findFirst().orElseThrow().id();
        contractService.moveOut(contract.id(), memberId, new MoveOutRequest(date));
    }

    private void vehicle(Long tenantId, long fee) {
        vehicleService.create(tenantId, new VehicleRequest(VehicleType.MOTORBIKE, null, fee, null));
    }

    private List<ResidentResponse> residents() {
        return residentService.list().stream().filter(r -> mine.contains(r.tenantId())).toList();
    }

    @Test
    void listsHolderAndOccupantWithRoomContractAndDetails() {
        Long p101 = room("P101");
        Long an = tenant("An", LocalDate.of(2026, 6, 30));
        Long binh = tenant("Bình");
        ContractResponse contract = addMember(contract(p101, an, JAN_1), binh, FEB_1);

        assertThat(residents()).extracting(ResidentResponse::tenantId, ResidentResponse::fullName,
                        ResidentResponse::phone, ResidentResponse::roomId, ResidentResponse::roomCode,
                        ResidentResponse::contractId, ResidentResponse::role, ResidentResponse::moveInDate,
                        ResidentResponse::temporaryResidenceUntil)
                .containsExactly(
                        tuple(an, "AN", "0901234567", p101, "P101", contract.id(), MemberRole.HOLDER, JAN_1,
                                LocalDate.of(2026, 6, 30)),
                        tuple(binh, "BÌNH", "0901234567", p101, "P101", contract.id(), MemberRole.OCCUPANT, FEB_1,
                                null));
    }

    @Test
    void movedOutMemberIsNotListed() {
        Long p101 = room("P101");
        Long an = tenant("An");
        Long binh = tenant("Bình");
        ContractResponse contract = addMember(contract(p101, an, JAN_1), binh, JAN_1);
        moveOut(contract, binh, FEB_1);

        assertThat(residents()).extracting(ResidentResponse::tenantId).containsExactly(an);
    }

    @Test
    void membersOfEndedContractAreNotListed() {
        Long p101 = room("P101");
        Long an = tenant("An");
        Long binh = tenant("Bình");
        ContractResponse contract = addMember(contract(p101, an, JAN_1), binh, JAN_1);
        contractService.end(contract.id(), new EndContractRequest(FEB_1));

        assertThat(residents()).isEmpty();
    }

    @Test
    void transferredHolderIsListedOnceAsTheNewHolderOnly() {
        Long p101 = room("P101");
        Long an = tenant("An");
        Long binh = tenant("Bình");
        ContractResponse contract = addMember(contract(p101, an, JAN_1), binh, JAN_1);
        Long binhRow = contract.members().stream().filter(m -> m.tenantId().equals(binh)).findFirst()
                .orElseThrow().id();
        contractService.transfer(contract.id(), new TransferRequest(binhRow, FEB_1));

        assertThat(residents()).extracting(ResidentResponse::tenantId, ResidentResponse::role)
                .containsExactly(tuple(binh, MemberRole.HOLDER));
    }

    @Test
    void sortedByRoomCodeThenName() {
        Long p102 = room("P102");
        Long p101 = room("P101");
        Long cuong = tenant("Cường");
        Long an = tenant("An");
        Long dung = tenant("Dũng");
        Long binh = tenant("Bình");
        addMember(contract(p102, cuong, JAN_1), an, JAN_1);
        addMember(contract(p101, dung, JAN_1), binh, JAN_1);

        assertThat(residents()).extracting(ResidentResponse::roomCode, ResidentResponse::tenantId)
                .containsExactly(tuple("P101", binh), tuple("P101", dung), tuple("P102", an), tuple("P102", cuong));
    }

    @Test
    void countsVehiclesOfEachResidentIncludingFreeOnes() {
        Long p101 = room("P101");
        Long an = tenant("An");
        Long binh = tenant("Bình");
        addMember(contract(p101, an, JAN_1), binh, JAN_1);
        vehicle(an, 100_000);
        vehicle(an, 0);

        assertThat(residents()).extracting(ResidentResponse::tenantId, ResidentResponse::vehicleCount)
                .containsExactly(tuple(an, 2), tuple(binh, 0));
    }
}
