package com.example.rentalroom.room.dto;

/**
 * occupied: phòng đang có hợp đồng hiệu lực. hasDebt: phòng còn hoá đơn chưa thu (kể cả của người thuê cũ).
 */
public record RoomResponse(Long id, String code, long monthlyRent, String note, boolean occupied, boolean hasDebt) {
}
