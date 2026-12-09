package com.example.rentalroom.contract;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.tuple;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.contract.dto.AddMemberRequest;
import com.example.rentalroom.contract.dto.ContractMemberResponse;
import com.example.rentalroom.contract.dto.ContractResponse;
import com.example.rentalroom.contract.dto.CreateContractRequest;
import com.example.rentalroom.contract.dto.EndContractRequest;
import com.example.rentalroom.contract.dto.LivingTenantResponse;
import com.example.rentalroom.contract.dto.MoveOutRequest;
import com.example.rentalroom.contract.dto.OccupantResponse;
import com.example.rentalroom.contract.dto.TransferRequest;
import com.example.rentalroom.contract.dto.UndoableChangeResponse;
import com.example.rentalroom.invoice.InvoiceService;
import com.example.rentalroom.invoice.dto.InvoiceSummary;
import com.example.rentalroom.reading.ReadingService;
import com.example.rentalroom.reading.dto.SaveReadingRequest;
import com.example.rentalroom.room.RoomService;
import com.example.rentalroom.room.dto.RoomRequest;
import com.example.rentalroom.tenant.TenantService;
import com.example.rentalroom.tenant.dto.TenantRequest;
import jakarta.persistence.EntityManager;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;

/**
 * Contract members (holder + co-occupants, with move-in / move-out dates) need real queries over
 * active contracts: real services + H2, rolled back.
 */
@SpringBootTest
@Transactional
class ContractMemberTest {

    private static final LocalDate START = LocalDate.of(2026, 1, 1);

    @Autowired
    ContractService contractService;

    @Autowired
    RoomService roomService;

    @Autowired
    TenantService tenantService;

    @Autowired
    EntityManager entityManager;

    @Autowired
    InvoiceService invoiceService;

    @Autowired
    ReadingService readingService;

    private Long room(String code) {
        return roomService.create(new RoomRequest(code, 2_000_000, null)).id();
    }

    private Long tenant(String name) {
        return tenantService.create(new TenantRequest(name, "0901234567", null)).id();
    }

    private ContractResponse contract(Long roomId, Long tenantId, List<Long> occupantIds) {
        return contract(roomId, tenantId, START, occupantIds);
    }

    private ContractResponse contract(Long roomId, Long tenantId, LocalDate start, List<Long> occupantIds) {
        return contractService.create(
                new CreateContractRequest(roomId, tenantId, start, null, 0, 0, 0, null, occupantIds));
    }

    /** The person's latest member row in the response. */
    private ContractMemberResponse member(ContractResponse contract, Long tenantId) {
        return contract.members().stream()
                .filter(m -> m.tenantId().equals(tenantId))
                .reduce((first, second) -> second)
                .orElseThrow();
    }

    private Long memberId(ContractResponse contract, Long tenantId) {
        return member(contract, tenantId).id();
    }

    /** Reloads the contract from the database, so the assertions see what was really stored. */
    private ContractResponse reload(Long contractId) {
        entityManager.flush();
        entityManager.clear();
        return contractService.findAll(null).stream()
                .filter(c -> c.id().equals(contractId))
                .findFirst().orElseThrow();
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
    void createAddsHolderAndOccupantsAsMembers() {
        Long a = tenant("Nguyễn Văn A");
        Long b = tenant("Trần Thị B");
        Long c = tenant("Lê Văn C");

        ContractResponse created = contract(room("P101"), a, List.of(b, c));
        entityManager.flush();
        entityManager.clear();
        ContractResponse loaded = contractService.findAll(ContractStatus.ACTIVE).stream()
                .filter(r -> r.id().equals(created.id()))
                .findFirst().orElseThrow();

        assertThat(loaded.members())
                .extracting(ContractMemberResponse::tenantId, ContractMemberResponse::role,
                        ContractMemberResponse::moveInDate, ContractMemberResponse::moveOutDate)
                .containsExactlyInAnyOrder(
                        tuple(a, MemberRole.HOLDER, START, null),
                        tuple(b, MemberRole.OCCUPANT, START, null),
                        tuple(c, MemberRole.OCCUPANT, START, null));
        assertThat(loaded.occupants()).containsExactly(
                new OccupantResponse(c, "LÊ VĂN C"), new OccupantResponse(b, "TRẦN THỊ B"));
        assertThat(loaded.undoableChange()).isNull();
    }

    @Test
    void holderLivingElsewhereIsRejected() {
        Long a = tenant("Nguyễn Văn A");
        contract(room("P101"), a, List.of());
        Long roomId = room("P102");

        expectError(() -> contract(roomId, a, List.of()), HttpStatus.CONFLICT,
                "NGUYỄN VĂN A đang ở phòng P101 (hợp đồng còn hiệu lực)");
    }

    @Test
    void moveInBeforeLatestMoveOutIsRejected() {
        Long a = tenant("Nguyễn Văn A");
        ContractResponse old = contract(room("P101"), a, List.of());
        contractService.end(old.id(), new EndContractRequest(LocalDate.of(2026, 3, 10)));
        Long roomId = room("P102");

        expectError(() -> contract(roomId, a, LocalDate.of(2026, 3, 5), List.of()), HttpStatus.BAD_REQUEST,
                "NGUYỄN VĂN A dọn khỏi phòng P101 ngày 10/03/2026, ngày vào phải từ ngày đó trở đi");

        ContractResponse created = contract(roomId, a, LocalDate.of(2026, 3, 10), List.of());
        assertThat(created.status()).isEqualTo(ContractStatus.ACTIVE);
    }

    @Test
    void occupantMoveInBeforeLatestMoveOutIsRejected() {
        Long b = tenant("Trần Thị B");
        ContractResponse old = contract(room("P101"), tenant("Nguyễn Văn A"), List.of(b));
        contractService.end(old.id(), new EndContractRequest(LocalDate.of(2026, 3, 10)));
        Long roomId = room("P102");
        Long d = tenant("Phạm Văn D");

        expectError(() -> contract(roomId, d, LocalDate.of(2026, 3, 9), List.of(b)), HttpStatus.BAD_REQUEST,
                "TRẦN THỊ B dọn khỏi phòng P101 ngày 10/03/2026, ngày vào phải từ ngày đó trở đi");
    }

    @Test
    void endingContractMovesEveryoneOut() {
        Long a = tenant("Nguyễn Văn A");
        Long b = tenant("Trần Thị B");
        ContractResponse created = contract(room("P101"), a, List.of(b));

        ContractResponse ended = contractService.end(created.id(), new EndContractRequest(LocalDate.of(2026, 3, 10)));

        assertThat(ended.members()).hasSize(2)
                .allSatisfy(m -> assertThat(m.moveOutDate()).isEqualTo(LocalDate.of(2026, 3, 10)));
        assertThat(ended.occupants()).isEmpty();
    }

    @Test
    void livingListsCurrentMembersOfActiveContracts() {
        Long a = tenant("Nguyễn Văn A");
        Long b = tenant("Trần Thị B");
        contract(room("P101"), a, List.of(b));
        Long c = tenant("Lê Văn C");
        ContractResponse old = contract(room("P102"), c, List.of());
        contractService.end(old.id(), new EndContractRequest(LocalDate.of(2026, 3, 10)));
        entityManager.flush();
        entityManager.clear();

        List<LivingTenantResponse> living = contractService.living();

        assertThat(living).contains(new LivingTenantResponse(a, "P101"), new LivingTenantResponse(b, "P101"));
        assertThat(living).extracting(LivingTenantResponse::tenantId).doesNotContain(c);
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

        // Moving in on the day they left the old room is allowed.
        ContractResponse created = contract(room("P102"), tenant("Phạm Văn D"), LocalDate.of(2026, 6, 30), List.of(b));

        assertThat(created.occupants()).extracting(OccupantResponse::id).containsExactly(b);
    }

    // ---- Add / move out / transfer / undo ----

    private static final LocalDate FEB_1 = LocalDate.of(2026, 2, 1);
    private static final LocalDate MAR_1 = LocalDate.of(2026, 3, 1);

    @Test
    void addsOccupantLater() {
        Long a = tenant("Nguyễn Văn A");
        Long b = tenant("Trần Thị B");
        ContractResponse created = contract(room("P101"), a, List.of());

        contractService.addMember(created.id(), new AddMemberRequest(b, FEB_1));
        ContractResponse loaded = reload(created.id());

        assertThat(member(loaded, b))
                .extracting(ContractMemberResponse::role, ContractMemberResponse::moveInDate,
                        ContractMemberResponse::moveOutDate)
                .containsExactly(MemberRole.OCCUPANT, FEB_1, null);
        assertThat(loaded.occupants()).containsExactly(new OccupantResponse(b, "TRẦN THỊ B"));
        assertThat(loaded.undoableChange())
                .isEqualTo(new UndoableChangeResponse(MemberEventType.ADD, "TRẦN THỊ B", FEB_1));
    }

    @Test
    void addRejectsMoveInBeforeContractStart() {
        Long b = tenant("Trần Thị B");
        ContractResponse created = contract(room("P101"), tenant("Nguyễn Văn A"), List.of());

        expectError(() -> contractService.addMember(created.id(), new AddMemberRequest(b, START.minusDays(1))),
                HttpStatus.BAD_REQUEST, "Ngày vào phải từ ngày bắt đầu hợp đồng (01/01/2026)");
    }

    @Test
    void addRejectsFutureDate() {
        Long b = tenant("Trần Thị B");
        ContractResponse created = contract(room("P101"), tenant("Nguyễn Văn A"), List.of());

        expectError(() -> contractService.addMember(created.id(), new AddMemberRequest(b, LocalDate.of(2099, 1, 1))),
                HttpStatus.BAD_REQUEST, "Ngày không được ở tương lai");
    }

    @Test
    void addRejectsPersonLivingElsewhere() {
        Long b = tenant("Trần Thị B");
        contract(room("P102"), b, List.of());
        ContractResponse created = contract(room("P101"), tenant("Nguyễn Văn A"), List.of());

        expectError(() -> contractService.addMember(created.id(), new AddMemberRequest(b, FEB_1)),
                HttpStatus.CONFLICT, "TRẦN THỊ B đang ở phòng P102 (hợp đồng còn hiệu lực)");
    }

    @Test
    void addRejectsMoreThanTenOccupants() {
        List<Long> ten = new ArrayList<>();
        for (int i = 0; i < 10; i++) {
            ten.add(tenant("Người " + i));
        }
        ContractResponse created = contract(room("P101"), tenant("Nguyễn Văn A"), ten);
        Long eleventh = tenant("Trần Thị B");

        expectError(() -> contractService.addMember(created.id(), new AddMemberRequest(eleventh, FEB_1)),
                HttpStatus.BAD_REQUEST, "Tối đa 10 người ở cùng");
    }

    @Test
    void addToMissingContractIs404() {
        Long b = tenant("Trần Thị B");

        expectError(() -> contractService.addMember(999_999L, new AddMemberRequest(b, FEB_1)),
                HttpStatus.NOT_FOUND, "Không tìm thấy hợp đồng");
    }

    @Test
    void moveOutSetsDateAndKeepsRow() {
        Long a = tenant("Nguyễn Văn A");
        Long b = tenant("Trần Thị B");
        ContractResponse created = contract(room("P101"), a, List.of(b));

        contractService.moveOut(created.id(), memberId(created, b), new MoveOutRequest(MAR_1));
        ContractResponse loaded = reload(created.id());

        assertThat(loaded.members()).hasSize(2);
        assertThat(member(loaded, b).moveOutDate()).isEqualTo(MAR_1);
        assertThat(loaded.occupants()).isEmpty();
        assertThat(loaded.undoableChange())
                .isEqualTo(new UndoableChangeResponse(MemberEventType.MOVE_OUT, "TRẦN THỊ B", MAR_1));
    }

    @Test
    void moveOutRejectsHolder() {
        Long a = tenant("Nguyễn Văn A");
        ContractResponse created = contract(room("P101"), a, List.of());

        expectError(() -> contractService.moveOut(created.id(), memberId(created, a), new MoveOutRequest(MAR_1)),
                HttpStatus.BAD_REQUEST, "Người đứng tên không dọn đi trực tiếp, hãy chuyển giao hợp đồng");
    }

    @Test
    void moveOutRejectsDateBeforeMoveIn() {
        Long b = tenant("Trần Thị B");
        ContractResponse created = contract(room("P101"), tenant("Nguyễn Văn A"), List.of());
        ContractResponse withB = contractService.addMember(created.id(), new AddMemberRequest(b, MAR_1));

        expectError(() -> contractService.moveOut(created.id(), memberId(withB, b), new MoveOutRequest(FEB_1)),
                HttpStatus.BAD_REQUEST, "Ngày dọn đi phải từ ngày vào (01/03/2026)");
    }

    @Test
    void moveOutTwiceIs409() {
        Long b = tenant("Trần Thị B");
        ContractResponse created = contract(room("P101"), tenant("Nguyễn Văn A"), List.of(b));
        contractService.moveOut(created.id(), memberId(created, b), new MoveOutRequest(FEB_1));

        expectError(() -> contractService.moveOut(created.id(), memberId(created, b), new MoveOutRequest(MAR_1)),
                HttpStatus.CONFLICT, "Người này đã dọn đi");
    }

    @Test
    void moveOutOfMemberFromAnotherContractIs404() {
        Long b = tenant("Trần Thị B");
        ContractResponse other = contract(room("P102"), tenant("Phạm Văn D"), List.of(b));
        ContractResponse created = contract(room("P101"), tenant("Nguyễn Văn A"), List.of());

        expectError(() -> contractService.moveOut(created.id(), memberId(other, b), new MoveOutRequest(FEB_1)),
                HttpStatus.NOT_FOUND, "Không tìm thấy người ở");
    }

    @Test
    void transferMakesOccupantTheHolder() {
        Long a = tenant("Nguyễn Văn A");
        Long b = tenant("Trần Thị B");
        ContractResponse created = contract(room("P101"), a, List.of(b));

        contractService.transfer(created.id(), new TransferRequest(memberId(created, b), MAR_1));
        ContractResponse loaded = reload(created.id());

        assertThat(loaded.tenantId()).isEqualTo(b);
        assertThat(loaded.tenantName()).isEqualTo("TRẦN THỊ B");
        assertThat(member(loaded, a))
                .extracting(ContractMemberResponse::role, ContractMemberResponse::moveOutDate)
                .containsExactly(MemberRole.HOLDER, MAR_1);
        assertThat(member(loaded, b))
                .extracting(ContractMemberResponse::role, ContractMemberResponse::moveInDate,
                        ContractMemberResponse::moveOutDate)
                .containsExactly(MemberRole.HOLDER, START, null);
        assertThat(loaded.occupants()).isEmpty();
        assertThat(loaded.undoableChange())
                .isEqualTo(new UndoableChangeResponse(MemberEventType.TRANSFER, "TRẦN THỊ B", MAR_1));
    }

    @Test
    void transferRejectsPersonWhoIsNotLivingHere() {
        Long a = tenant("Nguyễn Văn A");
        Long b = tenant("Trần Thị B");
        ContractResponse created = contract(room("P101"), a, List.of(b));
        contractService.moveOut(created.id(), memberId(created, b), new MoveOutRequest(FEB_1));

        expectError(() -> contractService.transfer(created.id(), new TransferRequest(memberId(created, b), MAR_1)),
                HttpStatus.BAD_REQUEST, "Người nhận phải đang ở cùng trong phòng");
        expectError(() -> contractService.transfer(created.id(), new TransferRequest(memberId(created, a), MAR_1)),
                HttpStatus.BAD_REQUEST, "Người nhận phải đang ở cùng trong phòng");
    }

    @Test
    void transferRejectsDateBeforeReceiverMovedIn() {
        Long b = tenant("Trần Thị B");
        ContractResponse created = contract(room("P101"), tenant("Nguyễn Văn A"), List.of());
        ContractResponse withB = contractService.addMember(created.id(), new AddMemberRequest(b, MAR_1));

        expectError(() -> contractService.transfer(created.id(), new TransferRequest(memberId(withB, b), FEB_1)),
                HttpStatus.BAD_REQUEST, "Ngày chuyển giao phải từ ngày vào của cả hai người");
    }

    @Test
    void undoAddRemovesMember() {
        Long a = tenant("Nguyễn Văn A");
        Long b = tenant("Trần Thị B");
        ContractResponse created = contract(room("P101"), a, List.of());
        contractService.addMember(created.id(), new AddMemberRequest(b, FEB_1));
        entityManager.flush();

        contractService.undo(created.id());
        ContractResponse loaded = reload(created.id());

        assertThat(loaded.members()).extracting(ContractMemberResponse::tenantId).containsExactly(a);
        assertThat(loaded.occupants()).isEmpty();
        assertThat(loaded.undoableChange()).isNull();
    }

    @Test
    void undoMoveOutClearsDate() {
        Long b = tenant("Trần Thị B");
        ContractResponse created = contract(room("P101"), tenant("Nguyễn Văn A"), List.of(b));
        contractService.moveOut(created.id(), memberId(created, b), new MoveOutRequest(FEB_1));
        entityManager.flush();

        contractService.undo(created.id());
        ContractResponse loaded = reload(created.id());

        assertThat(member(loaded, b).moveOutDate()).isNull();
        assertThat(loaded.occupants()).containsExactly(new OccupantResponse(b, "TRẦN THỊ B"));
        assertThat(loaded.undoableChange()).isNull();
    }

    @Test
    void undoMoveOutRejectedWhenPersonLivesElsewhere() {
        Long b = tenant("Trần Thị B");
        ContractResponse created = contract(room("P101"), tenant("Nguyễn Văn A"), List.of(b));
        contractService.moveOut(created.id(), memberId(created, b), new MoveOutRequest(FEB_1));
        contract(room("P102"), tenant("Phạm Văn D"), MAR_1, List.of(b));

        expectError(() -> contractService.undo(created.id()),
                HttpStatus.CONFLICT, "TRẦN THỊ B đang ở phòng P102 (hợp đồng còn hiệu lực)");
    }

    @Test
    void undoTransferRestoresHolder() {
        Long a = tenant("Nguyễn Văn A");
        Long b = tenant("Trần Thị B");
        ContractResponse created = contract(room("P101"), a, List.of(b));
        contractService.transfer(created.id(), new TransferRequest(memberId(created, b), MAR_1));
        entityManager.flush();

        contractService.undo(created.id());
        ContractResponse loaded = reload(created.id());

        assertThat(loaded.tenantId()).isEqualTo(a);
        assertThat(member(loaded, a))
                .extracting(ContractMemberResponse::role, ContractMemberResponse::moveOutDate)
                .containsExactly(MemberRole.HOLDER, null);
        assertThat(member(loaded, b).role()).isEqualTo(MemberRole.OCCUPANT);
        assertThat(loaded.occupants()).containsExactly(new OccupantResponse(b, "TRẦN THỊ B"));
        assertThat(loaded.undoableChange()).isNull();
    }

    @Test
    void undoTransferRejectedWhenOldHolderLivesElsewhere() {
        Long a = tenant("Nguyễn Văn A");
        Long b = tenant("Trần Thị B");
        ContractResponse created = contract(room("P101"), a, List.of(b));
        contractService.transfer(created.id(), new TransferRequest(memberId(created, b), FEB_1));
        ContractResponse other = contract(room("P102"), tenant("Phạm Văn D"), List.of());
        contractService.addMember(other.id(), new AddMemberRequest(a, MAR_1));

        expectError(() -> contractService.undo(created.id()),
                HttpStatus.CONFLICT, "NGUYỄN VĂN A đang ở phòng P102 (hợp đồng còn hiệu lực)");

        ContractResponse loaded = reload(created.id());
        assertThat(loaded.tenantId()).isEqualTo(b);
        assertThat(member(loaded, a).moveOutDate()).isEqualTo(FEB_1);
        assertThat(member(loaded, b).role()).isEqualTo(MemberRole.HOLDER);
        assertThat(loaded.undoableChange())
                .isEqualTo(new UndoableChangeResponse(MemberEventType.TRANSFER, "TRẦN THỊ B", FEB_1));
    }

    @Test
    void undoTwiceUndoesTheTwoLatestChanges() {
        Long a = tenant("Nguyễn Văn A");
        Long b = tenant("Trần Thị B");
        Long c = tenant("Lê Văn C");
        ContractResponse created = contract(room("P101"), a, List.of(b));
        contractService.addMember(created.id(), new AddMemberRequest(c, FEB_1));
        contractService.moveOut(created.id(), memberId(created, b), new MoveOutRequest(MAR_1));
        entityManager.flush();

        ContractResponse afterFirst = contractService.undo(created.id());
        assertThat(afterFirst.undoableChange())
                .isEqualTo(new UndoableChangeResponse(MemberEventType.ADD, "LÊ VĂN C", FEB_1));
        entityManager.flush();
        contractService.undo(created.id());
        ContractResponse loaded = reload(created.id());

        assertThat(loaded.members())
                .extracting(ContractMemberResponse::tenantId, ContractMemberResponse::moveOutDate)
                .containsExactlyInAnyOrder(tuple(a, null), tuple(b, null));
        assertThat(loaded.undoableChange()).isNull();
    }

    @Test
    void undoWithNothingToUndoIs409() {
        ContractResponse created = contract(room("P101"), tenant("Nguyễn Văn A"), List.of());

        expectError(() -> contractService.undo(created.id()),
                HttpStatus.CONFLICT, "Không có thay đổi nào để hoàn tác");
    }

    @Test
    void actionsOnEndedContractAre409() {
        Long a = tenant("Nguyễn Văn A");
        Long b = tenant("Trần Thị B");
        Long c = tenant("Lê Văn C");
        ContractResponse created = contract(room("P101"), a, List.of(b));
        contractService.addMember(created.id(), new AddMemberRequest(c, FEB_1));
        ContractResponse ended = contractService.end(created.id(), new EndContractRequest(MAR_1));
        Long bRow = memberId(created, b);
        Long d = tenant("Phạm Văn D");

        assertThat(ended.undoableChange()).isNull();
        expectError(() -> contractService.addMember(created.id(), new AddMemberRequest(d, MAR_1)),
                HttpStatus.CONFLICT, "Hợp đồng đã kết thúc");
        expectError(() -> contractService.moveOut(created.id(), bRow, new MoveOutRequest(MAR_1)),
                HttpStatus.CONFLICT, "Hợp đồng đã kết thúc");
        expectError(() -> contractService.transfer(created.id(), new TransferRequest(bRow, MAR_1)),
                HttpStatus.CONFLICT, "Hợp đồng đã kết thúc");
        expectError(() -> contractService.undo(created.id()),
                HttpStatus.CONFLICT, "Hợp đồng đã kết thúc");
    }

    // ---- End date vs. member dates; undo vs. later stays elsewhere ----

    private static final LocalDate MAR_15 = LocalDate.of(2026, 3, 15);

    @Test
    void endRejectsDateBeforeLatestMoveIn() {
        Long b = tenant("Trần Thị B");
        ContractResponse created = contract(room("P101"), tenant("Nguyễn Văn A"), List.of());
        contractService.addMember(created.id(), new AddMemberRequest(b, MAR_1));

        expectError(() -> contractService.end(created.id(), new EndContractRequest(FEB_1)), HttpStatus.BAD_REQUEST,
                "Ngày kết thúc không được trước ngày 01/03/2026 (ngày vào/ra gần nhất của người ở)");
        assertThat(reload(created.id()).status()).isEqualTo(ContractStatus.ACTIVE);
    }

    @Test
    void endRejectsDateBeforeRecordedMoveOut() {
        Long b = tenant("Trần Thị B");
        ContractResponse created = contract(room("P101"), tenant("Nguyễn Văn A"), List.of(b));
        contractService.moveOut(created.id(), memberId(created, b), new MoveOutRequest(MAR_15));

        expectError(() -> contractService.end(created.id(), new EndContractRequest(MAR_1)), HttpStatus.BAD_REQUEST,
                "Ngày kết thúc không được trước ngày 15/03/2026 (ngày vào/ra gần nhất của người ở)");
    }

    @Test
    void endAllowsDateOnLatestMoveIn() {
        Long b = tenant("Trần Thị B");
        ContractResponse created = contract(room("P101"), tenant("Nguyễn Văn A"), List.of());
        contractService.addMember(created.id(), new AddMemberRequest(b, MAR_1));

        ContractResponse ended = contractService.end(created.id(), new EndContractRequest(MAR_1));

        assertThat(member(ended, b).moveOutDate()).isEqualTo(MAR_1);
    }

    @Test
    void earliestEndDateFollowsLatestMemberDateAndIsNullOnceEnded() {
        Long b = tenant("Trần Thị B");
        ContractResponse created = contract(room("P101"), tenant("Nguyễn Văn A"), List.of());
        assertThat(created.earliestEndDate()).isEqualTo(START);

        ContractResponse withB = contractService.addMember(created.id(), new AddMemberRequest(b, FEB_1));
        assertThat(withB.earliestEndDate()).isEqualTo(FEB_1);

        ContractResponse movedOut = contractService.moveOut(created.id(), memberId(withB, b), new MoveOutRequest(MAR_1));
        assertThat(movedOut.earliestEndDate()).isEqualTo(MAR_1);

        ContractResponse ended = contractService.end(created.id(), new EndContractRequest(MAR_15));
        assertThat(ended.earliestEndDate()).isNull();
    }

    @Test
    void undoMoveOutRejectedWhenPersonStayedElsewhereAfterwards() {
        Long b = tenant("Trần Thị B");
        ContractResponse created = contract(room("P101"), tenant("Nguyễn Văn A"), List.of(b));
        contractService.moveOut(created.id(), memberId(created, b), new MoveOutRequest(FEB_1));
        // B lived in P102 from 01/03 and has already left it, so B is not "living elsewhere" now.
        ContractResponse other = contract(room("P102"), tenant("Phạm Văn D"), MAR_1, List.of(b));
        contractService.moveOut(other.id(), memberId(other, b), new MoveOutRequest(MAR_15));

        expectError(() -> contractService.undo(created.id()), HttpStatus.CONFLICT,
                "Không hoàn tác được: TRẦN THỊ B đã ở phòng P102 từ ngày 01/03/2026");
        assertThat(member(reload(created.id()), b).moveOutDate()).isEqualTo(FEB_1);
    }

    @Test
    void undoMoveOutRejectedWhenLaterStayStartsOnTheMoveOutDay() {
        Long b = tenant("Trần Thị B");
        ContractResponse created = contract(room("P101"), tenant("Nguyễn Văn A"), List.of(b));
        contractService.moveOut(created.id(), memberId(created, b), new MoveOutRequest(FEB_1));
        ContractResponse other = contract(room("P102"), tenant("Phạm Văn D"), FEB_1, List.of(b));
        contractService.end(other.id(), new EndContractRequest(MAR_1));

        expectError(() -> contractService.undo(created.id()), HttpStatus.CONFLICT,
                "Không hoàn tác được: TRẦN THỊ B đã ở phòng P102 từ ngày 01/02/2026");
    }

    @Test
    void undoTransferRejectedWhenOldHolderStayedElsewhereAfterwards() {
        Long a = tenant("Nguyễn Văn A");
        Long b = tenant("Trần Thị B");
        ContractResponse created = contract(room("P101"), a, List.of(b));
        contractService.transfer(created.id(), new TransferRequest(memberId(created, b), FEB_1));
        ContractResponse other = contract(room("P102"), tenant("Phạm Văn D"), List.of());
        ContractResponse withA = contractService.addMember(other.id(), new AddMemberRequest(a, MAR_1));
        contractService.moveOut(other.id(), memberId(withA, a), new MoveOutRequest(MAR_15));

        expectError(() -> contractService.undo(created.id()), HttpStatus.CONFLICT,
                "Không hoàn tác được: NGUYỄN VĂN A đã ở phòng P102 từ ngày 01/03/2026");
        assertThat(reload(created.id()).tenantId()).isEqualTo(b);
    }

    @Test
    void undoMoveOutAllowedWhenEarlierStayElsewhereEndedBefore() {
        Long b = tenant("Trần Thị B");
        // B lived in P100 before joining P101; that older stay must not block the undo.
        ContractResponse old = contract(room("P100"), tenant("Phạm Văn D"), List.of(b));
        contractService.end(old.id(), new EndContractRequest(LocalDate.of(2026, 1, 10)));
        ContractResponse created = contract(room("P101"), tenant("Nguyễn Văn A"), LocalDate.of(2026, 1, 10), List.of(b));
        contractService.moveOut(created.id(), memberId(created, b), new MoveOutRequest(FEB_1));
        entityManager.flush();

        contractService.undo(created.id());

        assertThat(member(reload(created.id()), b).moveOutDate()).isNull();
    }

    @Test
    void invoiceAfterTransferUsesNewHolderName() {
        Long a = tenant("Nguyễn Văn A");
        Long b = tenant("Trần Thị B");
        Long roomId = room("P101");
        ContractResponse created = contract(roomId, a, List.of(b));
        readingService.save(roomId, YearMonth.of(2026, 1), new SaveReadingRequest(100, 10));
        Long januaryId = invoiceService.generate(YearMonth.of(2026, 1), roomId).created().get(0).id();

        contractService.transfer(created.id(), new TransferRequest(memberId(created, b), FEB_1));
        readingService.save(roomId, YearMonth.of(2026, 2), new SaveReadingRequest(200, 20));
        InvoiceSummary february = invoiceService.generate(YearMonth.of(2026, 2), roomId).created().get(0);
        entityManager.flush();
        entityManager.clear();

        assertThat(february.tenantName()).isEqualTo("TRẦN THỊ B");
        assertThat(invoiceService.get(januaryId).tenantName()).isEqualTo("NGUYỄN VĂN A");
    }
}
