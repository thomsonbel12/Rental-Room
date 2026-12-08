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

    @Column(name = "bank_name", length = 100)
    private String bankName;

    @Column(name = "bank_account_number", length = 30)
    private String bankAccountNumber;

    @Column(name = "bank_account_holder", length = 100)
    private String bankAccountHolder;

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

    public String getBankName() {
        return bankName;
    }

    public String getBankAccountNumber() {
        return bankAccountNumber;
    }

    public String getBankAccountHolder() {
        return bankAccountHolder;
    }

    /** Values must already be trimmed; null means "not set". */
    public void updatePayment(String bankName, String bankAccountNumber, String bankAccountHolder) {
        this.bankName = bankName;
        this.bankAccountNumber = bankAccountNumber;
        this.bankAccountHolder = bankAccountHolder;
    }
}
