package com.example.rentalroom.billing;

/** A fixed monthly fee (internet, trash...) in VND. */
public record FeeItem(String name, long amount) {
}
