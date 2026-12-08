package com.example.rentalroom.maintenance;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.example.rentalroom.expense.Expense;
import com.example.rentalroom.expense.ExpenseRepository;
import com.example.rentalroom.maintenance.dto.CompleteMaintenanceRequest;
import com.example.rentalroom.maintenance.dto.MaintenanceResponse;
import com.example.rentalroom.room.RoomService;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Optional;
import org.junit.jupiter.api.Test;

/** complete / reopen must read the request with the row-locking finder, so two clicks cannot both pass the status check. */
class MaintenanceLockTest {

    private static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final LocalDate TODAY = LocalDate.of(2026, 12, 9);

    private final MaintenanceRepository repository = mock(MaintenanceRepository.class);
    private final ExpenseRepository expenseRepository = mock(ExpenseRepository.class);
    private final MaintenanceService service = new MaintenanceService(repository, mock(RoomService.class),
            expenseRepository, Clock.fixed(TODAY.atStartOfDay(ZONE).toInstant(), ZONE));

    private MaintenanceRequest open() {
        return new MaintenanceRequest(null, "Đèn", null, LocalDate.of(2026, 12, 1), MaintenanceStatus.OPEN);
    }

    @Test
    void completeReadsWithTheLockingFinder() {
        when(repository.findByIdForUpdate(1L)).thenReturn(Optional.of(open()));
        when(expenseRepository.save(any(Expense.class))).thenAnswer(call -> call.getArgument(0));

        MaintenanceResponse done = service.complete(1L, new CompleteMaintenanceRequest(TODAY, 50_000L));

        assertThat(done.status()).isEqualTo(MaintenanceStatus.DONE);
        verify(repository).findByIdForUpdate(1L);
        verify(repository, never()).findById(anyLong());
    }

    @Test
    void reopenReadsWithTheLockingFinder() {
        MaintenanceRequest request = open();
        request.complete(TODAY, null, null);
        when(repository.findByIdForUpdate(1L)).thenReturn(Optional.of(request));

        service.reopen(1L);

        verify(repository).findByIdForUpdate(1L);
        verify(repository, never()).findById(anyLong());
    }
}
