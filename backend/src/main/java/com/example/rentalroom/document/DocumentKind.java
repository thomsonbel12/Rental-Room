package com.example.rentalroom.document;

public enum DocumentKind {
    /** Front of the national ID card (CCCD) — at most one per tenant, a new upload replaces it. */
    ID_FRONT,
    /** Back of the national ID card — at most one per tenant. */
    ID_BACK,
    /** Scan / photo of the paper contract. */
    CONTRACT_SCAN,
    OTHER;

    /** ID card sides are single slots: uploading again replaces the old file. */
    public boolean isSingleSlot() {
        return this == ID_FRONT || this == ID_BACK;
    }
}
