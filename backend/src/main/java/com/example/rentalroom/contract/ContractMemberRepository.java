package com.example.rentalroom.contract;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ContractMemberRepository extends JpaRepository<ContractMember, Long> {

    /** The person's current stays (no move-out date) under ACTIVE contracts. Normally at most one. */
    @Query("""
            select m from ContractMember m join fetch m.contract c join fetch c.room
            where m.tenant.id = :tenantId
              and m.moveOutDate is null
              and c.status = com.example.rentalroom.contract.ContractStatus.ACTIVE
            """)
    List<ContractMember> findCurrentLivingIn(@Param("tenantId") Long tenantId);

    /** The person's stay with the latest move-out date, over all contracts. */
    @Query("""
            select m from ContractMember m join fetch m.contract c join fetch c.room
            where m.tenant.id = :tenantId and m.moveOutDate is not null
            order by m.moveOutDate desc, m.id desc
            limit 1
            """)
    Optional<ContractMember> findLatestMoveOut(@Param("tenantId") Long tenantId);

    /**
     * The person's earliest stay, other than the given member row, that moved in on or after {@code since}
     * (any room, any contract status). Used to refuse undoing a move-out that would overlap a later stay.
     */
    @Query("""
            select m from ContractMember m join fetch m.contract c join fetch c.room
            where m.tenant.id = :tenantId and m.id <> :excludedMemberId and m.moveInDate >= :since
            order by m.moveInDate, m.id
            limit 1
            """)
    Optional<ContractMember> findFirstOtherStayFrom(@Param("tenantId") Long tenantId,
            @Param("excludedMemberId") Long excludedMemberId, @Param("since") LocalDate since);

    /** The person's stays (any room, any contract status) that touch at least one day of [periodStart, periodEnd]. */
    @Query("""
            select m from ContractMember m join fetch m.contract c join fetch c.room
            where m.tenant.id = :tenantId
              and m.moveInDate <= :periodEnd
              and (m.moveOutDate is null or m.moveOutDate >= :periodStart)
            """)
    List<ContractMember> findOverlapping(@Param("tenantId") Long tenantId,
            @Param("periodStart") LocalDate periodStart, @Param("periodEnd") LocalDate periodEnd);

    /** Stays in the room (under any of its contracts) that touch at least one day of [periodStart, periodEnd]. */
    @Query("""
            select m from ContractMember m join fetch m.tenant join fetch m.contract c
            where c.room.id = :roomId
              and m.moveInDate <= :periodEnd
              and (m.moveOutDate is null or m.moveOutDate >= :periodStart)
            """)
    List<ContractMember> findOverlappingInRoom(@Param("roomId") Long roomId,
            @Param("periodStart") LocalDate periodStart, @Param("periodEnd") LocalDate periodEnd);

    /**
     * Everyone currently living under an ACTIVE contract (no move-out date), with contract, room and person
     * loaded in the same query. Sorted by room code, then name, then person id.
     */
    @Query("""
            select m from ContractMember m join fetch m.contract c join fetch c.room r join fetch m.tenant t
            where m.moveOutDate is null
              and c.status = com.example.rentalroom.contract.ContractStatus.ACTIVE
            order by r.code, t.fullName, t.id, m.id
            """)
    List<ContractMember> findAllCurrentLiving();
}
