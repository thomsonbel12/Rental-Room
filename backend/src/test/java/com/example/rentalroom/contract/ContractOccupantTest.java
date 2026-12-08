package com.example.rentalroom.contract;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.contract.dto.ContractResponse;
import com.example.rentalroom.contract.dto.CreateContractRequest;
import com.example.rentalroom.contract.dto.EndContractRequest;
import com.example.rentalroom.contract.dto.OccupantResponse;
import com.example.rentalroom.room.RoomService;
import com.example.rentalroom.room.dto.RoomRequest;
import com.example.rentalroom.tenant.TenantService;
import com.example.rentalroom.tenant.dto.TenantRequest;
import jakarta.persistence.EntityManager;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;

/** Co-occupants ("người ở cùng") need real queries over active contracts: real services + H2, rolled back. */
@SpringBootTest
@Transactional
class ContractOccupantTest {

    private static final LocalDate START = LocalDate.of(2026, 1, 1);

    @Autowired
    ContractService contractService;

    @Autowired
    RoomService roomService;

    @Autowired
    TenantService tenantService;

    @Autowired
    EntityManager entityManager;

    private Long room(String code) {
        return roomService.create(new RoomRequest(code, 2_000_000, null)).id();
    }

    private Long tenant(String name) {
        return tenantService.create(new TenantRequest(name, "0901234567", null)).id();
    }

    private ContractResponse contract(Long roomId, Long tenantId, List<Long> occupantIds) {
        return contractService.create(
                new CreateContractRequest(roomId, tenantId, START, null, 0, 0, 0, null, occupantIds));
    }

    private void expectError(Runnable action, HttpStatus status, String message) {
        assertThatThrownBy(action::run)
                .isInstanceOfSatisfying(BusinessException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(status);
                    assertThat(e.getMessage()).isEqualTo(message);
                });
    }

    @Test
    void createsContractWithOccupantsSortedByName() {
        Long a = tenant("Nguyễn Văn A");
        Long b = tenant("Trần Thị B");
        Long c = tenant("Lê Văn C");

        ContractResponse created = contract(room("P101"), a, List.of(b, c));

        assertThat(created.occupants()).containsExactly(
                new OccupantResponse(c, "LÊ VĂN C"), new OccupantResponse(b, "TRẦN THỊ B"));
    }

    @Test
    void listsOccupantsFromTheDatabase() {
        Long a = tenant("Nguyễn Văn A");
        Long b = tenant("Trần Thị B");
        contract(room("P101"), a, List.of(b));
        entityManager.flush();
        entityManager.clear();

        assertThat(contractService.findAll(ContractStatus.ACTIVE))
                .filteredOn(c -> c.roomCode().equals("P101"))
                .singleElement()
                .extracting(ContractResponse::occupants)
                .isEqualTo(List.of(new OccupantResponse(b, "TRẦN THỊ B")));
    }

    @Test
    void contractWithoutOccupantListHasNone() {
        ContractResponse created = contractService.create(
                new CreateContractRequest(room("P101"), tenant("Nguyễn Văn A"), START, null, 0, 0, 0));

        assertThat(created.occupants()).isEmpty();
    }

    @Test
    void shouldRejectMainTenantAsOccupant() {
        Long a = tenant("Nguyễn Văn A");
        Long roomId = room("P101");

        expectError(() -> contract(roomId, a, List.of(a)), HttpStatus.BAD_REQUEST,
                "Người đứng tên hợp đồng không cần chọn lại ở mục người ở cùng");
    }

    @Test
    void shouldRejectSameOccupantTwice() {
        Long a = tenant("Nguyễn Văn A");
        Long b = tenant("Trần Thị B");
        Long roomId = room("P101");

        expectError(() -> contract(roomId, a, List.of(b, b)), HttpStatus.BAD_REQUEST,
                "Mỗi người ở cùng chỉ chọn một lần");
    }

    @Test
    void shouldRejectUnknownOccupant() {
        Long a = tenant("Nguyễn Văn A");
        Long roomId = room("P101");

        expectError(() -> contract(roomId, a, List.of(999_999L)), HttpStatus.NOT_FOUND,
                "Không tìm thấy người thuê");
    }

    @Test
    void shouldRejectOccupantLivingInAnotherActiveContract() {
        Long b = tenant("Trần Thị B");
        contract(room("P101"), tenant("Nguyễn Văn A"), List.of(b));
        Long roomId = room("P102");
        Long d = tenant("Phạm Văn D");

        expectError(() -> contract(roomId, d, List.of(b)), HttpStatus.CONFLICT,
                "TRẦN THỊ B đang ở phòng P101 (hợp đồng còn hiệu lực)");
    }

    @Test
    void shouldRejectOccupantWhoRentsAnotherRoom() {
        Long a = tenant("Nguyễn Văn A");
        contract(room("P101"), a, List.of());
        Long roomId = room("P102");
        Long d = tenant("Phạm Văn D");

        expectError(() -> contract(roomId, d, List.of(a)), HttpStatus.CONFLICT,
                "NGUYỄN VĂN A đang ở phòng P101 (hợp đồng còn hiệu lực)");
    }

    @Test
    void allowsOccupantOnceTheirContractEnded() {
        Long b = tenant("Trần Thị B");
        ContractResponse old = contract(room("P101"), tenant("Nguyễn Văn A"), List.of(b));
        contractService.end(old.id(), new EndContractRequest(LocalDate.of(2026, 6, 30)));

        ContractResponse created = contract(room("P102"), tenant("Phạm Văn D"), List.of(b));

        assertThat(created.occupants()).extracting(OccupantResponse::id).containsExactly(b);
    }
}
