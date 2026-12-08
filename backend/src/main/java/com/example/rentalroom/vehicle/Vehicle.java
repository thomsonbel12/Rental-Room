package com.example.rentalroom.vehicle;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** A vehicle a tenant parks here, with its own monthly parking fee in VND. */
@Entity
@Table(name = "vehicle")
public class Vehicle {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tenant_id", nullable = false)
    private Long tenantId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private VehicleType type;

    /** Licence plate in uppercase; null for vehicles without one (bicycles...). */
    @Column(length = 20)
    private String plate;

    @Column(name = "monthly_fee", nullable = false)
    private long monthlyFee;

    @Column(length = 100)
    private String note;

    protected Vehicle() {
        // required by JPA
    }

    public Vehicle(Long tenantId, VehicleType type, String plate, long monthlyFee, String note) {
        this.tenantId = tenantId;
        update(type, plate, monthlyFee, note);
    }

    public void update(VehicleType type, String plate, long monthlyFee, String note) {
        this.type = type;
        this.plate = plate;
        this.monthlyFee = monthlyFee;
        this.note = note;
    }

    public Long getId() {
        return id;
    }

    public Long getTenantId() {
        return tenantId;
    }

    public VehicleType getType() {
        return type;
    }

    public String getPlate() {
        return plate;
    }

    public long getMonthlyFee() {
        return monthlyFee;
    }

    public String getNote() {
        return note;
    }
}
