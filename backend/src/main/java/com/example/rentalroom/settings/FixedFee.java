package com.example.rentalroom.settings;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "fixed_fee")
public class FixedFee {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 50)
    private String name;

    @Column(nullable = false)
    private long amount;

    /** 0-based order in which the landlord listed the fees. */
    @Column(nullable = false)
    private int position;

    protected FixedFee() {
        // required by JPA
    }

    public FixedFee(String name, long amount, int position) {
        this.name = name;
        this.amount = amount;
        this.position = position;
    }

    public String getName() {
        return name;
    }

    public long getAmount() {
        return amount;
    }

    public int getPosition() {
        return position;
    }
}
