package com.example.rentalroom.reading;

import com.example.rentalroom.room.Room;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.YearMonth;

/** The end-of-month electricity and water meter reading of one room. */
@Entity
@Table(name = "meter_reading")
public class MeterReading {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "room_id", nullable = false)
    private Room room;

    @Column(nullable = false, length = 7)
    private YearMonth period;

    @Column(nullable = false)
    private long electricity;

    @Column(nullable = false)
    private long water;

    protected MeterReading() {
        // required by JPA
    }

    public MeterReading(Room room, YearMonth period, long electricity, long water) {
        this.room = room;
        this.period = period;
        this.electricity = electricity;
        this.water = water;
    }

    public void update(long electricity, long water) {
        this.electricity = electricity;
        this.water = water;
    }

    public Long getId() {
        return id;
    }

    public Room getRoom() {
        return room;
    }

    public YearMonth getPeriod() {
        return period;
    }

    public long getElectricity() {
        return electricity;
    }

    public long getWater() {
        return water;
    }
}
