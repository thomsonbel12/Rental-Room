package com.example.rentalroom.maintenance;

import com.example.rentalroom.room.Room;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.LocalDate;

/** Something broken to fix, in one room or in the common area (room is null). */
@Entity
@Table(name = "maintenance_request")
public class MaintenanceRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Null means the common area (stairs, yard...). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "room_id")
    private Room room;

    @Column(nullable = false, length = 120)
    private String title;

    @Column(length = 500)
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private MaintenanceStatus status;

    @Column(name = "reported_date", nullable = false)
    private LocalDate reportedDate;

    @Column(name = "resolved_date")
    private LocalDate resolvedDate;

    /** Repair cost in VND, only when DONE and something was paid. */
    private Long cost;

    /** The REPAIR expense created on completion; null when there was no cost or it was deleted by hand. */
    @Column(name = "expense_id")
    private Long expenseId;

    protected MaintenanceRequest() {
        // required by JPA
    }

    public MaintenanceRequest(Room room, String title, String description, LocalDate reportedDate,
            MaintenanceStatus status) {
        this.room = room;
        this.title = title;
        this.description = description;
        this.reportedDate = reportedDate;
        this.status = status;
    }

    public void update(Room room, String title, String description, LocalDate reportedDate) {
        this.room = room;
        this.title = title;
        this.description = description;
        this.reportedDate = reportedDate;
    }

    public void changeStatus(MaintenanceStatus status) {
        this.status = status;
    }

    public void complete(LocalDate resolvedDate, Long cost, Long expenseId) {
        this.status = MaintenanceStatus.DONE;
        this.resolvedDate = resolvedDate;
        this.cost = cost;
        this.expenseId = expenseId;
    }

    /** Back to IN_PROGRESS; the completion (date, cost, expense link) is forgotten. */
    public void reopen() {
        this.status = MaintenanceStatus.IN_PROGRESS;
        this.resolvedDate = null;
        this.cost = null;
        this.expenseId = null;
    }

    public Long getId() {
        return id;
    }

    public Room getRoom() {
        return room;
    }

    public String getTitle() {
        return title;
    }

    public String getDescription() {
        return description;
    }

    public MaintenanceStatus getStatus() {
        return status;
    }

    public LocalDate getReportedDate() {
        return reportedDate;
    }

    public LocalDate getResolvedDate() {
        return resolvedDate;
    }

    public Long getCost() {
        return cost;
    }

    public Long getExpenseId() {
        return expenseId;
    }
}
