package com.example.rentalroom.maintenance;

/** OPEN (Mới báo) → IN_PROGRESS (Đang sửa) → DONE (Đã xong); labels are in the frontend. */
public enum MaintenanceStatus {
    OPEN,
    IN_PROGRESS,
    DONE
}
