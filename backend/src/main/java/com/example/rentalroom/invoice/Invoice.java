package com.example.rentalroom.invoice;

import com.example.rentalroom.billing.BillLine;
import com.example.rentalroom.contract.Contract;
import com.example.rentalroom.room.Room;
import jakarta.persistence.CascadeType;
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
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;

/** A monthly bill of one room. Everything on it is a snapshot taken when the invoice was generated. */
@Entity
@Table(name = "invoice")
public class Invoice {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "room_id", nullable = false)
    private Room room;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "contract_id", nullable = false)
    private Contract contract;

    @Column(nullable = false, length = 7)
    private YearMonth period;

    @Column(name = "tenant_name", nullable = false, length = 100)
    private String tenantName;

    @Column(name = "electricity_old", nullable = false)
    private long electricityOld;

    @Column(name = "electricity_new", nullable = false)
    private long electricityNew;

    @Column(name = "water_old", nullable = false)
    private long waterOld;

    @Column(name = "water_new", nullable = false)
    private long waterNew;

    @Column(nullable = false)
    private long total;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private InvoiceStatus status;

    @Column(name = "paid_at")
    private LocalDateTime paidAt;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @OneToMany(mappedBy = "invoice", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position ASC")
    private List<InvoiceLine> lines = new ArrayList<>();

    protected Invoice() {
        // required by JPA
    }

    public Invoice(Room room, Contract contract, YearMonth period, String tenantName,
            long electricityOld, long electricityNew, long waterOld, long waterNew,
            List<BillLine> billLines, long total) {
        this.room = room;
        this.contract = contract;
        this.period = period;
        this.tenantName = tenantName;
        this.electricityOld = electricityOld;
        this.electricityNew = electricityNew;
        this.waterOld = waterOld;
        this.waterNew = waterNew;
        this.total = total;
        this.status = InvoiceStatus.UNPAID;
        this.createdAt = LocalDateTime.now();
        for (int i = 0; i < billLines.size(); i++) {
            lines.add(new InvoiceLine(this, i, billLines.get(i)));
        }
    }

    public void markPaid() {
        this.status = InvoiceStatus.PAID;
        this.paidAt = LocalDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public Room getRoom() {
        return room;
    }

    public Contract getContract() {
        return contract;
    }

    public YearMonth getPeriod() {
        return period;
    }

    public String getTenantName() {
        return tenantName;
    }

    public long getElectricityOld() {
        return electricityOld;
    }

    public long getElectricityNew() {
        return electricityNew;
    }

    public long getWaterOld() {
        return waterOld;
    }

    public long getWaterNew() {
        return waterNew;
    }

    public long getTotal() {
        return total;
    }

    public InvoiceStatus getStatus() {
        return status;
    }

    public LocalDateTime getPaidAt() {
        return paidAt;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public List<InvoiceLine> getLines() {
        return lines;
    }
}
