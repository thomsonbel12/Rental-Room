package com.example.rentalroom.common;

/** Upper bounds shared by validation across features. */
public final class Limits {

    /** Max money amount in VND. */
    public static final long MAX_MONEY = 1_000_000_000L;

    /** Max electricity / water meter reading. */
    public static final long MAX_READING = 9_999_999L;

    private Limits() {
    }
}
