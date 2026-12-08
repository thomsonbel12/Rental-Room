package com.example.rentalroom.maintenance;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.expense.Expense;
import com.example.rentalroom.expense.ExpenseCategory;
import com.example.rentalroom.expense.ExpenseRepository;
import com.example.rentalroom.expense.ExpenseService;
import com.example.rentalroom.maintenance.dto.CompleteMaintenanceRequest;
import com.example.rentalroom.maintenance.dto.CreateMaintenanceRequest;
import com.example.rentalroom.maintenance.dto.MaintenanceResponse;
import com.example.rentalroom.maintenance.dto.UpdateMaintenanceRequest;
import com.example.rentalroom.room.RoomService;
import com.example.rentalroom.room.dto.RoomRequest;
import jakarta.persistence.EntityManager;
import java.time.Clock;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;

/** Real H2 database (rolled back after each test): completing creates an expense, the FKs matter. */
@SpringBootTest
@Transactional
class MaintenanceServiceTest {

    private static final LocalDate DEC_1 = LocalDate.of(2026, 12, 1);
    private static final LocalDate DEC_5 = LocalDate.of(2026, 12, 5);

    @Autowired
    MaintenanceService maintenanceService;

    @Autowired
    RoomService roomService;

    @Autowired
    ExpenseService expenseService;

    @Autowired
    ExpenseRepository expenseRepository;

    @Autowired
    EntityManager entityManager;

    @Autowired
    Clock clock;

    private Long room(String code) {
        return roomService.create(new RoomRequest(code, 3_000_000, null)).id();
    }

    private MaintenanceResponse report(Long roomId, String title, LocalDate reportedDate) {
        return maintenanceService.create(new CreateMaintenanceRequest(roomId, title, null, reportedDate, null));
    }

    private static void assertStatus(Runnable action, HttpStatus status, String message) {
        assertThatThrownBy(action::run)
                .isInstanceOf(BusinessException.class)
                .hasMessage(message)
                .extracting(e -> ((BusinessException) e).getStatus()).isEqualTo(status);
    }

    @Test
    void createsOpenRequestWithRoomCodeAndTrimmedText() {
        Long roomId = room("P101");

        MaintenanceResponse created = maintenanceService.create(new CreateMaintenanceRequest(
                roomId, "  Vòi nước rỉ ", "  Bồn rửa mặt ", DEC_1, null));

        assertThat(created.id()).isNotNull();
        assertThat(created).isEqualTo(new MaintenanceResponse(created.id(), roomId, "P101", "Vòi nước rỉ",
                "Bồn rửa mặt", MaintenanceStatus.OPEN, DEC_1, null, null, null));
    }

    @Test
    void createsCommonAreaRequestWithoutRoomAndBlankDescriptionAsNull() {
        MaintenanceResponse created = maintenanceService.create(new CreateMaintenanceRequest(
                null, "Đèn cầu thang", "   ", DEC_1, MaintenanceStatus.IN_PROGRESS));

        assertThat(created.roomId()).isNull();
        assertThat(created.roomCode()).isNull();
        assertThat(created.description()).isNull();
        assertThat(created.status()).isEqualTo(MaintenanceStatus.IN_PROGRESS);
    }

    @Test
    void rejectsCreatingDoneRequest() {
        assertStatus(() -> maintenanceService.create(new CreateMaintenanceRequest(
                null, "Đèn", null, DEC_1, MaintenanceStatus.DONE)), HttpStatus.BAD_REQUEST,
                "Phiếu mới chỉ ở trạng thái Mới báo hoặc Đang sửa; dùng Hoàn thành để đóng phiếu");
    }

    @Test
    void rejectsUnknownRoom() {
        assertStatus(() -> report(999_999L, "Đèn", DEC_1), HttpStatus.NOT_FOUND, "Không tìm thấy phòng");
    }

    @Test
    void listsUnfinishedFirstThenNewestReported() {
        Long p101 = room("P101");
        report(p101, "Cũ", DEC_1);
        MaintenanceResponse doneNewest = report(p101, "Xong", LocalDate.of(2026, 12, 8));
        maintenanceService.complete(doneNewest.id(), new CompleteMaintenanceRequest(LocalDate.of(2026, 12, 8), null));
        report(null, "Mới", DEC_5);

        assertThat(maintenanceService.list(null, null)).extracting(MaintenanceResponse::title)
                .containsExactly("Mới", "Cũ", "Xong");
    }

    @Test
    void filtersByStatusAndRoom() {
        Long p101 = room("P101");
        Long p102 = room("P102");
        report(p101, "A", DEC_1);
        MaintenanceResponse b = report(p102, "B", DEC_1);
        maintenanceService.complete(b.id(), new CompleteMaintenanceRequest(DEC_5, null));
        report(p102, "C", DEC_1);

        assertThat(maintenanceService.list(MaintenanceStatus.DONE, null)).extracting(MaintenanceResponse::title)
                .containsExactly("B");
        assertThat(maintenanceService.list(null, p102)).extracting(MaintenanceResponse::title)
                .containsExactlyInAnyOrder("B", "C");
        assertThat(maintenanceService.list(MaintenanceStatus.OPEN, p102)).extracting(MaintenanceResponse::title)
                .containsExactly("C");
    }

    @Test
    void updateChangesFieldsAndStatus() {
        Long p101 = room("P101");
        Long p102 = room("P102");
        MaintenanceResponse created = report(p101, "Đèn", DEC_1);

        MaintenanceResponse updated = maintenanceService.update(created.id(), new UpdateMaintenanceRequest(
                p102, "Đèn trần", "Hỏng chấn lưu", DEC_5, MaintenanceStatus.IN_PROGRESS));

        assertThat(updated).isEqualTo(new MaintenanceResponse(created.id(), p102, "P102", "Đèn trần",
                "Hỏng chấn lưu", MaintenanceStatus.IN_PROGRESS, DEC_5, null, null, null));
    }

    @Test
    void updateRejectsDoneStatus() {
        MaintenanceResponse created = report(null, "Đèn", DEC_1);

        assertStatus(() -> maintenanceService.update(created.id(), new UpdateMaintenanceRequest(
                null, "Đèn", null, DEC_1, MaintenanceStatus.DONE)), HttpStatus.BAD_REQUEST,
                "Muốn đánh dấu đã xong, hãy dùng Hoàn thành");
    }

    @Test
    void updateOfOpenRequestNeedsStatus() {
        MaintenanceResponse created = report(null, "Đèn", DEC_1);

        assertStatus(() -> maintenanceService.update(created.id(), new UpdateMaintenanceRequest(
                null, "Đèn", null, DEC_1, null)), HttpStatus.BAD_REQUEST, "Chưa chọn trạng thái");
    }

    @Test
    void updateOfDoneRequestKeepsStatusAndCompletion() {
        MaintenanceResponse created = report(null, "Đèn", DEC_1);
        MaintenanceResponse done = maintenanceService.complete(created.id(),
                new CompleteMaintenanceRequest(DEC_5, 80_000L));

        MaintenanceResponse updated = maintenanceService.update(created.id(), new UpdateMaintenanceRequest(
                null, "Đèn hành lang", null, DEC_1, MaintenanceStatus.OPEN));

        assertThat(updated.title()).isEqualTo("Đèn hành lang");
        assertThat(updated.status()).isEqualTo(MaintenanceStatus.DONE);
        assertThat(updated.resolvedDate()).isEqualTo(DEC_5);
        assertThat(updated.cost()).isEqualTo(80_000L);
        assertThat(updated.expenseId()).isEqualTo(done.expenseId());
    }

    @Test
    void updateOfDoneRequestCannotMoveReportedDateAfterResolvedDate() {
        MaintenanceResponse created = report(null, "Đèn", DEC_1);
        maintenanceService.complete(created.id(), new CompleteMaintenanceRequest(DEC_5, null));

        assertStatus(() -> maintenanceService.update(created.id(), new UpdateMaintenanceRequest(
                null, "Đèn", null, LocalDate.of(2026, 12, 6), null)), HttpStatus.BAD_REQUEST,
                "Ngày báo không được sau ngày sửa xong");
    }

    @Test
    void completeWithCostCreatesRepairExpense() {
        Long p101 = room("P101");
        MaintenanceResponse created = report(p101, "Vòi nước rỉ", DEC_1);

        MaintenanceResponse done = maintenanceService.complete(created.id(),
                new CompleteMaintenanceRequest(DEC_5, 150_000L));

        assertThat(done.status()).isEqualTo(MaintenanceStatus.DONE);
        assertThat(done.resolvedDate()).isEqualTo(DEC_5);
        assertThat(done.cost()).isEqualTo(150_000L);
        assertThat(done.expenseId()).isNotNull();
        Expense expense = expenseRepository.findById(done.expenseId()).orElseThrow();
        assertThat(expense.getCategory()).isEqualTo(ExpenseCategory.REPAIR);
        assertThat(expense.getDate()).isEqualTo(DEC_5);
        assertThat(expense.getAmount()).isEqualTo(150_000L);
        assertThat(expense.getDescription()).isEqualTo("Sửa: Vòi nước rỉ — phòng P101");
    }

    @Test
    void completeCommonAreaDescribesKhuChung() {
        MaintenanceResponse created = report(null, "Đèn cầu thang", DEC_1);

        MaintenanceResponse done = maintenanceService.complete(created.id(),
                new CompleteMaintenanceRequest(DEC_5, 40_000L));

        assertThat(expenseRepository.findById(done.expenseId()).orElseThrow().getDescription())
                .isEqualTo("Sửa: Đèn cầu thang — khu chung");
    }

    @Test
    void completeWithoutCostCreatesNoExpense() {
        long before = expenseRepository.count();
        MaintenanceResponse created = report(null, "Đèn", DEC_1);

        MaintenanceResponse done = maintenanceService.complete(created.id(), new CompleteMaintenanceRequest(DEC_1, null));

        assertThat(done.status()).isEqualTo(MaintenanceStatus.DONE);
        assertThat(done.cost()).isNull();
        assertThat(done.expenseId()).isNull();
        assertThat(expenseRepository.count()).isEqualTo(before);
    }

    @Test
    void completeRejectsResolvedDateBeforeReported() {
        MaintenanceResponse created = report(null, "Đèn", DEC_5);

        assertStatus(() -> maintenanceService.complete(created.id(), new CompleteMaintenanceRequest(DEC_1, null)),
                HttpStatus.BAD_REQUEST, "Ngày sửa xong không được trước ngày báo");
    }

    @Test
    void completeTwiceIsConflict() {
        MaintenanceResponse created = report(null, "Đèn", DEC_1);
        maintenanceService.complete(created.id(), new CompleteMaintenanceRequest(DEC_5, null));

        assertStatus(() -> maintenanceService.complete(created.id(), new CompleteMaintenanceRequest(DEC_5, null)),
                HttpStatus.CONFLICT, "Phiếu này đã hoàn thành");
    }

    @Test
    void reopenDeletesLinkedExpenseAndClearsCompletion() {
        MaintenanceResponse created = report(null, "Đèn", DEC_1);
        MaintenanceResponse done = maintenanceService.complete(created.id(),
                new CompleteMaintenanceRequest(DEC_5, 80_000L));

        MaintenanceResponse reopened = maintenanceService.reopen(created.id());

        assertThat(reopened.status()).isEqualTo(MaintenanceStatus.IN_PROGRESS);
        assertThat(reopened.resolvedDate()).isNull();
        assertThat(reopened.cost()).isNull();
        assertThat(reopened.expenseId()).isNull();
        assertThat(expenseRepository.existsById(done.expenseId())).isFalse();
    }

    @Test
    void reopenAfterExpenseWasDeletedByHandStillWorks() {
        MaintenanceResponse created = report(null, "Đèn", DEC_1);
        MaintenanceResponse done = maintenanceService.complete(created.id(),
                new CompleteMaintenanceRequest(DEC_5, 80_000L));
        expenseService.delete(done.expenseId());
        entityManager.flush();
        entityManager.clear();

        assertThat(maintenanceService.list(null, null).getFirst().expenseId()).isNull();
        MaintenanceResponse reopened = maintenanceService.reopen(created.id());

        assertThat(reopened.status()).isEqualTo(MaintenanceStatus.IN_PROGRESS);
    }

    @Test
    void reopenOfUnfinishedRequestIsConflict() {
        MaintenanceResponse created = report(null, "Đèn", DEC_1);

        assertStatus(() -> maintenanceService.reopen(created.id()), HttpStatus.CONFLICT, "Phiếu này chưa hoàn thành");
    }

    @Test
    void deleteKeepsLinkedExpense() {
        MaintenanceResponse created = report(null, "Đèn", DEC_1);
        MaintenanceResponse done = maintenanceService.complete(created.id(),
                new CompleteMaintenanceRequest(DEC_5, 80_000L));

        maintenanceService.delete(created.id());
        entityManager.flush();

        assertThat(maintenanceService.list(null, null)).isEmpty();
        assertThat(expenseRepository.existsById(done.expenseId())).isTrue();
    }

    @Test
    void editingDoneRequestRenamesItsLinkedExpense() {
        room("P101");
        Long p102 = room("P102");
        MaintenanceResponse created = report(null, "Đèn", DEC_1);
        MaintenanceResponse done = maintenanceService.complete(created.id(),
                new CompleteMaintenanceRequest(DEC_5, 80_000L));

        maintenanceService.update(created.id(), new UpdateMaintenanceRequest(
                p102, "Đèn trần", null, DEC_1, null));

        Expense expense = expenseRepository.findById(done.expenseId()).orElseThrow();
        assertThat(expense.getDescription()).isEqualTo("Sửa: Đèn trần — phòng P102");
        assertThat(expense.getAmount()).isEqualTo(80_000L);
        assertThat(expense.getDate()).isEqualTo(DEC_5);
    }

    @Test
    void rejectsReportedDateInTheFuture() {
        LocalDate tomorrow = LocalDate.now(clock).plusDays(1);

        assertStatus(() -> report(null, "Đèn", tomorrow), HttpStatus.BAD_REQUEST,
                "Ngày báo không được ở tương lai");
        MaintenanceResponse created = report(null, "Đèn", DEC_1);
        assertStatus(() -> maintenanceService.update(created.id(), new UpdateMaintenanceRequest(
                null, "Đèn", null, tomorrow, MaintenanceStatus.OPEN)), HttpStatus.BAD_REQUEST,
                "Ngày báo không được ở tương lai");
    }

    @Test
    void rejectsResolvedDateInTheFuture() {
        MaintenanceResponse created = report(null, "Đèn", DEC_1);

        assertStatus(() -> maintenanceService.complete(created.id(),
                new CompleteMaintenanceRequest(LocalDate.now(clock).plusDays(1), null)), HttpStatus.BAD_REQUEST,
                "Ngày sửa xong không được ở tương lai");
    }

    @Test
    void deleteUnknownIsNotFound() {
        assertStatus(() -> maintenanceService.delete(999_999L), HttpStatus.NOT_FOUND, "Không tìm thấy phiếu sửa chữa");
    }

    @Test
    void deletingRoomDeletesItsRequests() {
        Long p101 = room("P101");
        report(p101, "Đèn", DEC_1);
        entityManager.flush();
        entityManager.clear();

        roomService.delete(p101);
        entityManager.flush();
        entityManager.clear();

        assertThat(maintenanceService.list(null, null)).isEmpty();
    }
}
