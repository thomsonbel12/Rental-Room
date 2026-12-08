package com.example.rentalroom.contract;

import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ContractRepository extends JpaRepository<Contract, Long> {

    boolean existsByActiveRoomId(Long activeRoomId);

    /** Latest end date among the room's contracts, or null when none has ended. */
    @Query("select max(c.endDate) from Contract c where c.room.id = :roomId")
    LocalDate findLatestEndDate(@Param("roomId") Long roomId);

    List<Contract> findAllByOrderByStartDateDescIdDesc();

    List<Contract> findAllByStatusOrderByStartDateDescIdDesc(ContractStatus status);

    /** Contracts of the room that overlap the period [periodStart, periodEnd] (both inclusive). */
    @Query("""
            select c from Contract c
            where c.room.id = :roomId
              and c.startDate <= :periodEnd
              and (c.endDate is null or c.endDate >= :periodStart)
            order by c.startDate
            """)
    List<Contract> findOverlapping(@Param("roomId") Long roomId,
            @Param("periodEnd") LocalDate periodEnd,
            @Param("periodStart") LocalDate periodStart);

    /** Active contracts where the person is the named tenant or a co-occupant. */
    @Query("""
            select distinct c from Contract c left join c.occupants o
            where c.status = com.example.rentalroom.contract.ContractStatus.ACTIVE
              and (c.tenant.id = :tenantId or o.id = :tenantId)
            """)
    List<Contract> findActiveLivingIn(@Param("tenantId") Long tenantId);
}
