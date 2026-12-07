package com.example.rentalroom.common;

/** Body of every error response: { "message": "..." } with a Vietnamese message. */
public record ErrorResponse(String message) {
}
