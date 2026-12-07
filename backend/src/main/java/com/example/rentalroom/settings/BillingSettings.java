package com.example.rentalroom.settings;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** The single settings row (id is always 1). */
@Entity
@Table(name = "billing_settings")
public class BillingSettings {

    public static final long SINGLE_ROW_ID = 1L;

    @Id
    private Long id;

    @Column(name = "electricity_price", nullable = false)
    private long electricityPrice;

    @Column(name = "water_price", nullable = false)
    private long waterPrice;

    protected BillingSettings() {
        // required by JPA
    }

    public long getElectricityPrice() {
        return electricityPrice;
    }

    public long getWaterPrice() {
        return waterPrice;
    }

    public void update(long electricityPrice, long waterPrice) {
        this.electricityPrice = electricityPrice;
        this.waterPrice = waterPrice;
    }
}
