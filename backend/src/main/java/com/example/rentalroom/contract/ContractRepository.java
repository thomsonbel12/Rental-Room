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

    /** Room and dates of every contract (ACTIVE or ENDED) overlapping [first, last], both inclusive. */
    @Query("""
            select new com.example.rentalroom.contract.ContractSpan(c.room.id, c.startDate, c.endDate)
            from Contract c
            where c.startDate <= :last
              and (c.endDate is null or c.endDate >= :first)
            """)
    List<ContractSpan> findSpansOverlapping(@Param("first") LocalDate first, @Param("last") LocalDate last);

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
}
