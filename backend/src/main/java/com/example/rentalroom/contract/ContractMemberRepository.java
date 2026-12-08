package com.example.rentalroom.contract;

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

    /** Everyone currently living under an ACTIVE contract. */
    @Query("""
            select m from ContractMember m join fetch m.contract c join fetch c.room r
            where m.moveOutDate is null
              and c.status = com.example.rentalroom.contract.ContractStatus.ACTIVE
            order by r.code, m.id
            """)
    List<ContractMember> findAllCurrentLiving();
}
