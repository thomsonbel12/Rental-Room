package com.example.rentalroom.room;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** A monthly fee charged only to one room, on top of the shared fixed fees. Amount in VND. */
@Entity
@Table(name = "room_fee")
public class RoomFee {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "room_id", nullable = false)
    private Long roomId;

    @Column(nullable = false, length = 50)
    private String name;

    @Column(nullable = false)
    private long amount;

    /** 0-based order in which the landlord listed the fees. */
    @Column(nullable = false)
    private int position;

    protected RoomFee() {
        // required by JPA
    }

    public RoomFee(Long roomId, String name, long amount, int position) {
        this.roomId = roomId;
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
}
