package com.example.rentalroom.contract;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.contract.dto.ContractResponse;
import com.example.rentalroom.contract.dto.CreateContractRequest;
import com.example.rentalroom.contract.dto.DepositRefundRequest;
import com.example.rentalroom.contract.dto.EndContractRequest;
import com.example.rentalroom.contract.dto.MoveOutRequest;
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

/** Marking an ended contract's deposit as refunded: real services + H2, rolled back. */
@SpringBootTest
@Transactional
class ContractDepositRefundTest {

    private static final LocalDate START = LocalDate.of(2026, 1, 1);
    private static final LocalDate END = LocalDate.of(2026, 3, 10);

    @Autowired
    ContractService contractService;

    @Autowired
    RoomService roomService;

    @Autowired
    TenantService tenantService;

    @Autowired
    EntityManager entityManager;

    private Long tenant(String name) {
        return tenantService.create(new TenantRequest(name, "0901234567", null)).id();
    }

    private ContractResponse activeContract(Long holderId, List<Long> occupantIds) {
        Long roomId = roomService.create(new RoomRequest("P101", 2_000_000, null)).id();
        return contractService.create(
                new CreateContractRequest(roomId, holderId, START, null, 1_000_000, 0, 0, null, occupantIds));
    }

    private ContractResponse endedContract(Long holderId, List<Long> occupantIds) {
        ContractResponse created = activeContract(holderId, occupantIds);
        return contractService.end(created.id(), new EndContractRequest(END));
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
    void marksDepositRefundedToAMember() {
        Long a = tenant("Nguyễn Văn A");
        Long b = tenant("Trần Thị B");
        ContractResponse ended = endedContract(a, List.of(b));

        ContractResponse marked = contractService.markDepositRefunded(ended.id(),
                new DepositRefundRequest(b, LocalDate.of(2026, 3, 12)));

        assertThat(marked.depositRefundedToId()).isEqualTo(b);
        assertThat(marked.depositRefundedToName()).isEqualTo("TRẦN THỊ B");
        assertThat(marked.depositRefundedDate()).isEqualTo(LocalDate.of(2026, 3, 12));
        ContractResponse stored = reload(ended.id());
        assertThat(stored.depositRefundedToId()).isEqualTo(b);
        assertThat(stored.depositRefundedDate()).isEqualTo(LocalDate.of(2026, 3, 12));
    }

    @Test
    void acceptsAMemberWhoMovedOutBeforeTheEnd() {
        Long a = tenant("Nguyễn Văn A");
        Long b = tenant("Trần Thị B");
        ContractResponse created = activeContract(a, List.of(b));
        Long bMemberId = created.members().stream().filter(m -> m.tenantId().equals(b)).findFirst().orElseThrow().id();
        contractService.moveOut(created.id(), bMemberId, new MoveOutRequest(LocalDate.of(2026, 2, 1)));
        contractService.end(created.id(), new EndContractRequest(END));

        ContractResponse marked = contractService.markDepositRefunded(created.id(),
                new DepositRefundRequest(b, END));

        assertThat(marked.depositRefundedToId()).isEqualTo(b);
    }

    @Test
    void markingAgainOverwritesTheRecipient() {
        Long a = tenant("Nguyễn Văn A");
        Long b = tenant("Trần Thị B");
        ContractResponse ended = endedContract(a, List.of(b));
        contractService.markDepositRefunded(ended.id(), new DepositRefundRequest(b, LocalDate.of(2026, 3, 12)));

        ContractResponse marked = contractService.markDepositRefunded(ended.id(),
                new DepositRefundRequest(a, LocalDate.of(2026, 3, 15)));

        assertThat(marked.depositRefundedToId()).isEqualTo(a);
        assertThat(marked.depositRefundedDate()).isEqualTo(LocalDate.of(2026, 3, 15));
    }

    @Test
    void rejectsActiveContract() {
        Long a = tenant("Nguyễn Văn A");
        ContractResponse active = activeContract(a, List.of());

        expectError(() -> contractService.markDepositRefunded(active.id(), new DepositRefundRequest(a, START)),
                HttpStatus.CONFLICT, "Hợp đồng chưa kết thúc");
    }

    @Test
    void rejectsNonMember() {
        Long a = tenant("Nguyễn Văn A");
        Long stranger = tenant("Lê Văn C");
        ContractResponse ended = endedContract(a, List.of());

        expectError(() -> contractService.markDepositRefunded(ended.id(), new DepositRefundRequest(stranger, END)),
                HttpStatus.BAD_REQUEST, "Người nhận cọc phải là người từng ở trong hợp đồng");
    }

    @Test
    void rejectsDateBeforeStart() {
        Long a = tenant("Nguyễn Văn A");
        ContractResponse ended = endedContract(a, List.of());

        expectError(() -> contractService.markDepositRefunded(ended.id(),
                        new DepositRefundRequest(a, START.minusDays(1))),
                HttpStatus.BAD_REQUEST, "Ngày trả cọc phải từ ngày bắt đầu hợp đồng");
    }

    @Test
    void rejectsFutureDate() {
        Long a = tenant("Nguyễn Văn A");
        ContractResponse ended = endedContract(a, List.of());

        expectError(() -> contractService.markDepositRefunded(ended.id(),
                        new DepositRefundRequest(a, LocalDate.of(2099, 1, 1))),
                HttpStatus.BAD_REQUEST, "Ngày không được ở tương lai");
    }

    @Test
    void clearRemovesTheMark() {
        Long a = tenant("Nguyễn Văn A");
        ContractResponse ended = endedContract(a, List.of());
        contractService.markDepositRefunded(ended.id(), new DepositRefundRequest(a, END));

        ContractResponse cleared = contractService.clearDepositRefund(ended.id());

        assertThat(cleared.depositRefundedToId()).isNull();
        assertThat(cleared.depositRefundedToName()).isNull();
        assertThat(cleared.depositRefundedDate()).isNull();
        assertThat(reload(ended.id()).depositRefundedToId()).isNull();
    }

    @Test
    void clearRejectsActiveContract() {
        ContractResponse active = activeContract(tenant("Nguyễn Văn A"), List.of());

        expectError(() -> contractService.clearDepositRefund(active.id()),
                HttpStatus.CONFLICT, "Hợp đồng chưa kết thúc");
    }
}
