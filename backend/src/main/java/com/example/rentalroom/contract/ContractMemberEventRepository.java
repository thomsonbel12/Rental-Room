package com.example.rentalroom.contract;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ContractMemberEventRepository extends JpaRepository<ContractMemberEvent, Long> {

    /** The contract's latest member change (the one that can be undone). */
    Optional<ContractMemberEvent> findFirstByContractIdOrderByIdDesc(Long contractId);
}
