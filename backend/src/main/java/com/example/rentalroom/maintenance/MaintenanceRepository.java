package com.example.rentalroom.maintenance;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface MaintenanceRepository extends JpaRepository<MaintenanceRequest, Long> {

    /** Every request with its room, unfinished first, then newest reported, then newest id. */
    @Query("""
            SELECT m FROM MaintenanceRequest m LEFT JOIN FETCH m.room
            ORDER BY CASE WHEN m.status = com.example.rentalroom.maintenance.MaintenanceStatus.DONE THEN 1 ELSE 0 END,
                     m.reportedDate DESC, m.id DESC
            """)
    List<MaintenanceRequest> findAllSorted();
}
