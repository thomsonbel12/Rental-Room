package com.example.rentalroom.amenity;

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

/** A piece of furniture placed in one room, with how many and in what state. */
@Entity
@Table(name = "room_amenity")
public class RoomAmenity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "room_id", nullable = false)
    private Long roomId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "amenity_id")
    private Amenity amenity;

    @Column(nullable = false)
    private int quantity;

    @Enumerated(EnumType.STRING)
    @Column(name = "item_condition", nullable = false, length = 20)
    private AmenityCondition condition;

    @Column(length = 200)
    private String note;

    /** 0-based order in which the landlord listed the furniture. */
    @Column(nullable = false)
    private int position;

    protected RoomAmenity() {
        // required by JPA
    }

    public RoomAmenity(Long roomId, Amenity amenity, int quantity, AmenityCondition condition, String note,
            int position) {
        this.roomId = roomId;
        this.amenity = amenity;
        this.quantity = quantity;
        this.condition = condition;
        this.note = note;
        this.position = position;
    }

    public Amenity getAmenity() {
        return amenity;
    }

    public int getQuantity() {
        return quantity;
    }

    public AmenityCondition getCondition() {
        return condition;
    }

    public String getNote() {
        return note;
    }
}
