package com.example.rentalroom.document;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DocumentRepository extends JpaRepository<Document, Long> {

    List<Document> findByOwnerTypeAndOwnerIdOrderByUploadedAtDescIdDesc(OwnerType ownerType, Long ownerId);

    List<Document> findByOwnerTypeAndOwnerIdAndKind(OwnerType ownerType, Long ownerId, DocumentKind kind);

    long countByOwnerTypeAndOwnerId(OwnerType ownerType, Long ownerId);
}
