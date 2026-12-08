package com.example.rentalroom.vehicle;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.example.rentalroom.billing.FeeItem;
import com.example.rentalroom.common.BusinessException;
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
import com.example.rentalroom.vehicle.dto.VehicleRequest;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;

/**
 * Which room pays for a vehicle depends on real stays (contract members) over several rooms:
 * real services + H2, rolled back after each test.
 */
@SpringBootTest
@Transactional
class VehicleFeeServiceTest {

    private static final YearMonth JAN = YearMonth.of(2026, 1);
    private static final YearMonth FEB = YearMonth.of(2026, 2);
    private static final LocalDate JAN_1 = LocalDate.of(2026, 1, 1);
    private static final LocalDate FEB_1 = LocalDate.of(2026, 2, 1);

    @Autowired
    VehicleFeeService vehicleFeeService;

    @Autowired
    VehicleService vehicleService;

    @Autowired
    ContractService contractService;

    @Autowired
    RoomService roomService;

    @Autowired
    TenantService tenantService;

    private Long room(String code) {
        return roomService.create(new RoomRequest(code, 2_000_000, null)).id();
    }

    private Long tenant(String name) {
        return tenantService.create(new TenantRequest(name, "0901234567", null)).id();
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

    private void vehicle(Long tenantId, VehicleType type, String plate, long fee) {
        vehicleService.create(tenantId, new VehicleRequest(type, plate, fee, null));
    }

    private void motorbike(Long tenantId, String plate, long fee) {
        vehicle(tenantId, VehicleType.MOTORBIKE, plate, fee);
    }

    @Test
    void chargesEachVehicleOfPeopleLivingInTheRoom() {
        Long p101 = room("P101");
        Long a = tenant("An");
        contract(p101, a, JAN_1);
        motorbike(a, "59X1-123.45", 100_000);

        assertThat(vehicleFeeService.feesFor(p101, FEB))
                .containsExactly(new FeeItem("Gửi xe máy 59X1-123.45", 100_000));
    }

    @Test
    void chargesEveryMemberSortedByNameThenVehicle() {
        Long p101 = room("P101");
        Long binh = tenant("Bình");
        Long an = tenant("An");
        ContractResponse contract = contract(p101, binh, JAN_1);
        addMember(contract, an, JAN_1);
        vehicle(binh, VehicleType.CAR, "51A-999.99", 1_000_000);
        motorbike(an, "59X1-111.11", 100_000);
        vehicle(an, VehicleType.OTHER, "XE ĐIỆN", 50_000);

        assertThat(vehicleFeeService.feesFor(p101, FEB)).containsExactly(
                new FeeItem("Gửi xe máy 59X1-111.11", 100_000),
                new FeeItem("Gửi xe XE ĐIỆN", 50_000),
                new FeeItem("Gửi ô tô 51A-999.99", 1_000_000));
    }

    @Test
    void zeroFeeVehicleIsSkipped() {
        Long p101 = room("P101");
        Long a = tenant("An");
        contract(p101, a, JAN_1);
        motorbike(a, "59X1-000.00", 0);
        motorbike(a, "59X1-123.45", 100_000);

        assertThat(vehicleFeeService.feesFor(p101, FEB))
                .containsExactly(new FeeItem("Gửi xe máy 59X1-123.45", 100_000));
    }

    @Test
    void bicycleWithoutPlate() {
        Long p101 = room("P101");
        Long a = tenant("An");
        contract(p101, a, JAN_1);
        vehicle(a, VehicleType.BICYCLE, null, 30_000);

        assertThat(vehicleFeeService.feesFor(p101, FEB)).containsExactly(new FeeItem("Gửi xe đạp", 30_000));
    }

    @Test
    void movedMidMonthIsChargedOnlyInTheFirstRoom() {
        Long p101 = room("P101");
        Long p102 = room("P102");
        Long a = tenant("An");
        Long b = tenant("Bình");
        ContractResponse first = addMember(contract(p101, a, JAN_1), b, JAN_1);
        moveOut(first, b, LocalDate.of(2026, 2, 10));
        contract(p102, b, LocalDate.of(2026, 2, 10));
        motorbike(b, "59X1-123.45", 100_000);

        assertThat(vehicleFeeService.feesFor(p101, FEB))
                .containsExactly(new FeeItem("Gửi xe máy 59X1-123.45", 100_000));
        assertThat(vehicleFeeService.feesFor(p102, FEB)).isEmpty();
    }

    @Test
    void movedOutOnTheFirstIsStillChargedInTheOldRoomThatMonth() {
        Long p101 = room("P101");
        Long p102 = room("P102");
        Long a = tenant("An");
        Long b = tenant("Bình");
        ContractResponse first = addMember(contract(p101, a, JAN_1), b, JAN_1);
        moveOut(first, b, FEB_1);
        contract(p102, b, FEB_1);
        motorbike(b, "59X1-123.45", 100_000);

        // The P101 stay (from 01/01) touches 01/02 and started earlier than the P102 stay.
        assertThat(vehicleFeeService.feesFor(p101, FEB)).hasSize(1);
        assertThat(vehicleFeeService.feesFor(p102, FEB)).isEmpty();
        assertThat(vehicleFeeService.feesFor(p102, YearMonth.of(2026, 3))).hasSize(1);
    }

    @Test
    void movedInMidMonthIsChargedInTheNewRoom() {
        Long p102 = room("P102");
        Long c = tenant("Cường");
        contract(p102, c, LocalDate.of(2026, 2, 15));
        motorbike(c, "59X1-123.45", 100_000);

        assertThat(vehicleFeeService.feesFor(p102, FEB)).hasSize(1);
        assertThat(vehicleFeeService.feesFor(p102, JAN)).isEmpty();
    }

    @Test
    void personWhoLeftBeforeTheMonthIsNotCharged() {
        Long p101 = room("P101");
        Long a = tenant("An");
        Long b = tenant("Bình");
        ContractResponse contract = addMember(contract(p101, a, JAN_1), b, JAN_1);
        moveOut(contract, b, LocalDate.of(2026, 1, 20));
        motorbike(b, "59X1-123.45", 100_000);

        assertThat(vehicleFeeService.feesFor(p101, JAN)).hasSize(1);
        assertThat(vehicleFeeService.feesFor(p101, FEB)).isEmpty();
    }

    @Test
    void sameDayStayLosesTheTieToTheStayStillGoingOn() {
        Long p101 = room("P101");
        Long p102 = room("P102");
        Long a = tenant("An");
        Long b = tenant("Bình");
        ContractResponse first = addMember(contract(p101, a, JAN_1), b, FEB_1);
        moveOut(first, b, FEB_1);
        contract(p102, b, FEB_1);
        motorbike(b, "59X1-123.45", 100_000);

        // Both stays start on 01/02: the one without a move-out date wins.
        assertThat(vehicleFeeService.feesFor(p101, FEB)).isEmpty();
        assertThat(vehicleFeeService.feesFor(p102, FEB)).hasSize(1);
    }

    @Test
    void tieOnMoveInGoesToTheLaterMoveOut() {
        Long p101 = room("P101");
        Long p102 = room("P102");
        Long p103 = room("P103");
        Long a = tenant("An");
        Long b = tenant("Bình");
        ContractResponse first = addMember(contract(p101, a, JAN_1), b, FEB_1);
        moveOut(first, b, FEB_1);
        ContractResponse second = contract(p102, b, FEB_1);
        contractService.end(second.id(), new EndContractRequest(LocalDate.of(2026, 2, 5)));
        contract(p103, b, LocalDate.of(2026, 2, 5));
        motorbike(b, "59X1-123.45", 100_000);

        assertThat(vehicleFeeService.feesFor(p101, FEB)).isEmpty();
        assertThat(vehicleFeeService.feesFor(p102, FEB)).hasSize(1);
        assertThat(vehicleFeeService.feesFor(p103, FEB)).isEmpty();
    }

    @Test
    void fullTieGoesToTheLowerId() {
        Long p101 = room("P101");
        Long p102 = room("P102");
        Long a = tenant("An");
        Long b = tenant("Bình");
        ContractResponse first = addMember(contract(p101, a, JAN_1), b, FEB_1);
        moveOut(first, b, FEB_1);
        ContractResponse second = contract(p102, b, FEB_1);
        contractService.end(second.id(), new EndContractRequest(FEB_1));
        motorbike(b, "59X1-123.45", 100_000);

        assertThat(vehicleFeeService.feesFor(p101, FEB)).hasSize(1);
        assertThat(vehicleFeeService.feesFor(p102, FEB)).isEmpty();
    }

    @Test
    void monthWithNoStayHasNoFees() {
        Long p101 = room("P101");
        Long a = tenant("An");
        motorbike(a, "59X1-123.45", 100_000);

        assertThat(vehicleFeeService.feesFor(p101, FEB)).isEmpty();

        contract(p101, a, LocalDate.of(2026, 3, 1));
        assertThat(vehicleFeeService.feesFor(p101, FEB)).isEmpty();
    }

    @Test
    void feesForMissingRoomIsEmptyButListThrowsNotFound() {
        assertThat(vehicleFeeService.feesFor(999_999L, FEB)).isEmpty();
        assertThatThrownBy(() -> vehicleFeeService.list(999_999L, FEB))
                .isInstanceOfSatisfying(BusinessException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.NOT_FOUND);
                    assertThat(e.getMessage()).isEqualTo("Không tìm thấy phòng");
                });
    }

    @Test
    void listReturnsTheSameFeesAsTheInvoice() {
        Long p101 = room("P101");
        Long a = tenant("An");
        contract(p101, a, JAN_1);
        motorbike(a, "59X1-123.45", 100_000);

        assertThat(vehicleFeeService.list(p101, FEB)).isEqualTo(vehicleFeeService.feesFor(p101, FEB))
                .isEqualTo(List.of(new FeeItem("Gửi xe máy 59X1-123.45", 100_000)));
    }
}
