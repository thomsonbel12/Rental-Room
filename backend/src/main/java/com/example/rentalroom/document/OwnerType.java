package com.example.rentalroom.document;

import java.util.Set;

/** What a document belongs to, and which kinds of document that owner may have. */
public enum OwnerType {
    TENANT("người thuê", Set.of(DocumentKind.ID_FRONT, DocumentKind.ID_BACK, DocumentKind.OTHER)),
    CONTRACT("hợp đồng", Set.of(DocumentKind.CONTRACT_SCAN, DocumentKind.OTHER));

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
}
