package com.example.rentalroom.contract.dto;

import com.example.rentalroom.contract.MemberRole;
import java.time.LocalDate;

/** One stay of a person under a contract; moveOutDate is null while they still live there. */
public record ContractMemberResponse(
        Long id,
        Long tenantId,
        String fullName,
        MemberRole role,
        LocalDate moveInDate,
        LocalDate moveOutDate) {
}
