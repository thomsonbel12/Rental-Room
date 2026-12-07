package com.example.rentalroom.room;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "room")
public class Room {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 20)
    private String code;

    @Column(name = "monthly_rent", nullable = false)
    private long monthlyRent;

    @Column(length = 200)
    private String note;

    protected Room() {
        // required by JPA
    }

    public Room(String code, long monthlyRent, String note) {
        this.code = code;
        this.monthlyRent = monthlyRent;
        this.note = note;
    }

    public Long getId() {
        return id;
    }

    public String getCode() {
        return code;
    }

    public long getMonthlyRent() {
        return monthlyRent;
    }

    public String getNote() {
        return note;
    }

    public void update(String code, long monthlyRent, String note) {
        this.code = code;
        this.monthlyRent = monthlyRent;
        this.note = note;
    }
}
