package com.example.rentalroom.document;

import java.util.Set;

/** What a document belongs to, and which kinds of document that owner may have. */
public enum OwnerType {
    TENANT("người thuê", Set.of(DocumentKind.ID_FRONT, DocumentKind.ID_BACK, DocumentKind.OTHER)),
    CONTRACT("hợp đồng", Set.of(DocumentKind.CONTRACT_SCAN, DocumentKind.OTHER)),
    /** A meter_reading row (one room, one month): photos of its electricity and water meters, images only. */
    READING("chỉ số điện nước", Set.of(DocumentKind.METER_ELECTRICITY, DocumentKind.METER_WATER));

    private final String label;
    private final Set<DocumentKind> allowedKinds;

    OwnerType(String label, Set<DocumentKind> allowedKinds) {
        this.label = label;
        this.allowedKinds = allowedKinds;
    }

    public String label() {
        return label;
    }

    public boolean allows(DocumentKind kind) {
        return allowedKinds.contains(kind);
    }

    /** Meter photos are photos: no PDF. */
    public boolean imagesOnly() {
        return this == READING;
    }
}
