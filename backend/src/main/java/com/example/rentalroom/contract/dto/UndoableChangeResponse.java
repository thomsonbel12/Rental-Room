package com.example.rentalroom.contract.dto;

import com.example.rentalroom.contract.MemberEventType;
import java.time.LocalDate;

/** The latest member change of an ACTIVE contract, which can still be undone. */
public record UndoableChangeResponse(MemberEventType type, String tenantName, LocalDate date) {
}
