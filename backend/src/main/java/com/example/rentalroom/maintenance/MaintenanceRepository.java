package com.example.rentalroom.maintenance;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MaintenanceRepository extends JpaRepository<MaintenanceRequest, Long> {

    /** Every request with its room, unfinished first, then newest reported, then newest id. */
    @Query("""
            SELECT m FROM MaintenanceRequest m LEFT JOIN FETCH m.room
            ORDER BY CASE WHEN m.status = com.example.rentalroom.maintenance.MaintenanceStatus.DONE THEN 1 ELSE 0 END,
                     m.reportedDate DESC, m.id DESC
            """)
    List<MaintenanceRequest> findAllSorted();

    /**
     * The request with its row locked until the transaction ends (SELECT ... FOR UPDATE): complete / reopen read
     * through this so two clicks at once cannot both pass the status check and write the expense twice.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT m FROM MaintenanceRequest m WHERE m.id = :id")
    Optional<MaintenanceRequest> findByIdForUpdate(@Param("id") Long id);
}
