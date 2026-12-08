package com.example.rentalroom.contract.dto;

import com.example.rentalroom.contract.ContractStatus;
import java.time.LocalDate;
import java.util.List;

/**
 * occupants = co-occupants living there now, by name; members = every stay (holder included,
 * past ones too), by move-in date. undoableChange is null when nothing can be undone.
 */
public record ContractResponse(
        Long id,
        Long roomId,
        String roomCode,
        Long tenantId,
        String tenantName,
        LocalDate startDate,
        LocalDate endDate,
        long monthlyRent,
        long deposit,
        long startElectricity,
        long startWater,
        ContractStatus status,
        LocalDate expectedEndDate,
        List<OccupantResponse> occupants,
        List<ContractMemberResponse> members,
        UndoableChangeResponse undoableChange,
        Long depositRefundedToId,
        String depositRefundedToName,
        LocalDate depositRefundedDate) {
}
