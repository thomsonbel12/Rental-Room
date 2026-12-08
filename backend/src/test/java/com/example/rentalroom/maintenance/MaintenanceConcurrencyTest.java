package com.example.rentalroom.maintenance;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.expense.ExpenseRepository;
import com.example.rentalroom.maintenance.dto.CompleteMaintenanceRequest;
import com.example.rentalroom.maintenance.dto.CreateMaintenanceRequest;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;

/**
 * Deliberately NOT @Transactional: two real transactions complete the same request at once. With the row lock,
 * exactly one wins and only one REPAIR expense is written; the other gets 409. Rows are deleted in @AfterEach.
 */
@SpringBootTest
class MaintenanceConcurrencyTest {

    @Autowired
    MaintenanceService maintenanceService;

    @Autowired
    MaintenanceRepository maintenanceRepository;

    @Autowired
    ExpenseRepository expenseRepository;

    private final List<Long> expenseIds = new ArrayList<>();

    @AfterEach
    void cleanUp() {
        maintenanceRepository.findAll().forEach(m -> {
            if (m.getExpenseId() != null) {
                expenseIds.add(m.getExpenseId());
            }
        });
        maintenanceRepository.deleteAll();
        expenseIds.forEach(id -> expenseRepository.findById(id).ifPresent(expenseRepository::delete));
    }

    @Test
    void twoSimultaneousCompletesCreateOnlyOneExpense() throws Exception {
        Long id = maintenanceService.create(new CreateMaintenanceRequest(
                null, "Đèn cầu thang", null, LocalDate.of(2026, 12, 1), null)).id();
        long expensesBefore = expenseRepository.count();
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            List<Future<HttpStatus>> results = new ArrayList<>();
            for (int i = 0; i < 2; i++) {
                results.add(pool.submit(() -> {
                    start.await();
                    try {
                        maintenanceService.complete(id, new CompleteMaintenanceRequest(LocalDate.of(2026, 12, 2), 80_000L));
                        return HttpStatus.OK;
                    } catch (BusinessException e) {
                        return e.getStatus();
                    }
                }));
            }
            start.countDown();
            List<HttpStatus> statuses = new ArrayList<>();
            for (Future<HttpStatus> result : results) {
                statuses.add(result.get(20, TimeUnit.SECONDS));
            }

            assertThat(statuses).containsExactlyInAnyOrder(HttpStatus.OK, HttpStatus.CONFLICT);
            assertThat(expenseRepository.count()).isEqualTo(expensesBefore + 1);
        } finally {
            pool.shutdownNow();
        }
    }
}
