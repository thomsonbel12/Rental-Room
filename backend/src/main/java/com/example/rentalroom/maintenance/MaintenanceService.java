package com.example.rentalroom.maintenance;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.expense.Expense;
import com.example.rentalroom.expense.ExpenseCategory;
import com.example.rentalroom.expense.ExpenseRepository;
import com.example.rentalroom.maintenance.dto.CompleteMaintenanceRequest;
import com.example.rentalroom.maintenance.dto.CreateMaintenanceRequest;
import com.example.rentalroom.maintenance.dto.MaintenanceResponse;
import com.example.rentalroom.maintenance.dto.UpdateMaintenanceRequest;
import com.example.rentalroom.room.Room;
import com.example.rentalroom.room.RoomService;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Repair requests. Completing one with a cost records the money as a REPAIR expense (so profit/loss sees it
 * without typing it twice); reopening removes that expense again so completing twice never counts it twice.
 */
@Service
public class MaintenanceService {

    private final MaintenanceRepository maintenanceRepository;
    private final RoomService roomService;
    private final ExpenseRepository expenseRepository;
    private final Clock clock;

    public MaintenanceService(MaintenanceRepository maintenanceRepository, RoomService roomService,
            ExpenseRepository expenseRepository, Clock clock) {
        this.maintenanceRepository = maintenanceRepository;
        this.roomService = roomService;
        this.expenseRepository = expenseRepository;
        this.clock = clock;
    }

    /** Both filters are optional; unfinished first, then newest reported. */
    @Transactional(readOnly = true)
    public List<MaintenanceResponse> list(MaintenanceStatus status, Long roomId) {
        return maintenanceRepository.findAllSorted().stream()
                .filter(m -> status == null || m.getStatus() == status)
                .filter(m -> roomId == null || (m.getRoom() != null && m.getRoom().getId().equals(roomId)))
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public MaintenanceResponse create(CreateMaintenanceRequest request) {
        MaintenanceStatus status = request.status() == null ? MaintenanceStatus.OPEN : request.status();
        if (status == MaintenanceStatus.DONE) {
            throw BusinessException.badRequest(
                    "Phiếu mới chỉ ở trạng thái Mới báo hoặc Đang sửa; dùng Hoàn thành để đóng phiếu");
        }
        requireNotFuture(request.reportedDate(), "Ngày báo không được ở tương lai");
        MaintenanceRequest maintenance = new MaintenanceRequest(roomOrNull(request.roomId()),
                request.title().trim(), blankToNull(request.description()), request.reportedDate(), status);
        return toResponse(maintenanceRepository.save(maintenance));
    }

    /**
     * A DONE request keeps its status and completion; only the text, room and reported date change, and its linked
     * expense is renamed to match (same transaction).
     */
    @Transactional
    public MaintenanceResponse update(Long id, UpdateMaintenanceRequest request) {
        MaintenanceRequest maintenance = getEntity(id);
        requireNotFuture(request.reportedDate(), "Ngày báo không được ở tương lai");
        if (maintenance.getStatus() == MaintenanceStatus.DONE) {
            if (request.reportedDate().isAfter(maintenance.getResolvedDate())) {
                throw BusinessException.badRequest("Ngày báo không được sau ngày sửa xong");
            }
        } else {
            if (request.status() == null) {
                throw BusinessException.badRequest("Chưa chọn trạng thái");
            }
            if (request.status() == MaintenanceStatus.DONE) {
                throw BusinessException.badRequest("Muốn đánh dấu đã xong, hãy dùng Hoàn thành");
            }
            maintenance.changeStatus(request.status());
        }
        maintenance.update(roomOrNull(request.roomId()), request.title().trim(),
                blankToNull(request.description()), request.reportedDate());
        if (maintenance.getExpenseId() != null) {
            expenseRepository.findById(maintenance.getExpenseId())
                    .ifPresent(expense -> expense.describe(expenseDescription(maintenance)));
        }
        return toResponse(maintenance);
    }

    @Transactional
    public MaintenanceResponse complete(Long id, CompleteMaintenanceRequest request) {
        MaintenanceRequest maintenance = getEntityForUpdate(id);
        if (maintenance.getStatus() == MaintenanceStatus.DONE) {
            throw BusinessException.conflict("Phiếu này đã hoàn thành");
        }
        LocalDate resolvedDate = request.resolvedDate();
        if (resolvedDate.isBefore(maintenance.getReportedDate())) {
            throw BusinessException.badRequest("Ngày sửa xong không được trước ngày báo");
        }
        requireNotFuture(resolvedDate, "Ngày sửa xong không được ở tương lai");
        Long expenseId = null;
        if (request.cost() != null) {
            Expense expense = expenseRepository.save(new Expense(resolvedDate, ExpenseCategory.REPAIR,
                    expenseDescription(maintenance), request.cost()));
            expenseId = expense.getId();
        }
        maintenance.complete(resolvedDate, request.cost(), expenseId);
        return toResponse(maintenance);
    }

    /** Back to IN_PROGRESS; the linked expense (if still there) is deleted so it is not counted twice. */
    @Transactional
    public MaintenanceResponse reopen(Long id) {
        MaintenanceRequest maintenance = getEntityForUpdate(id);
        if (maintenance.getStatus() != MaintenanceStatus.DONE) {
            throw BusinessException.conflict("Phiếu này chưa hoàn thành");
        }
        Long expenseId = maintenance.getExpenseId();
        if (expenseId != null) {
            expenseRepository.findById(expenseId).ifPresent(expenseRepository::delete);
        }
        maintenance.reopen();
        return toResponse(maintenance);
    }

    /** The linked expense stays: that money was really spent. */
    @Transactional
    public void delete(Long id) {
        maintenanceRepository.delete(getEntity(id));
    }

    private MaintenanceRequest getEntity(Long id) {
        return maintenanceRepository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("Không tìm thấy phiếu sửa chữa"));
    }

    /** Locked until the transaction ends, so a second complete / reopen waits and then sees the new status. */
    private MaintenanceRequest getEntityForUpdate(Long id) {
        return maintenanceRepository.findByIdForUpdate(id)
                .orElseThrow(() -> BusinessException.notFound("Không tìm thấy phiếu sửa chữa"));
    }

    private void requireNotFuture(LocalDate date, String message) {
        if (date.isAfter(LocalDate.now(clock))) {
            throw BusinessException.badRequest(message);
        }
    }

    private Room roomOrNull(Long roomId) {
        return roomId == null ? null : roomService.getEntity(roomId);
    }

    /** e.g. "Sửa: Vòi nước rỉ — phòng P101" or "Sửa: Đèn cầu thang — khu chung". */
    private static String expenseDescription(MaintenanceRequest maintenance) {
        String place = maintenance.getRoom() == null ? "khu chung" : "phòng " + maintenance.getRoom().getCode();
        return "Sửa: " + maintenance.getTitle() + " — " + place;
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private MaintenanceResponse toResponse(MaintenanceRequest m) {
        Room room = m.getRoom();
        return new MaintenanceResponse(m.getId(), room == null ? null : room.getId(),
                room == null ? null : room.getCode(), m.getTitle(), m.getDescription(), m.getStatus(),
                m.getReportedDate(), m.getResolvedDate(), m.getCost(), m.getExpenseId());
    }
}
