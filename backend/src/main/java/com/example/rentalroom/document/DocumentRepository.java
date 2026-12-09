package com.example.rentalroom.document;

import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface DocumentRepository extends JpaRepository<Document, Long> {

    List<Document> findByOwnerTypeAndOwnerIdOrderByUploadedAtDescIdDesc(OwnerType ownerType, Long ownerId);

    List<Document> findByOwnerTypeAndOwnerIdAndKind(OwnerType ownerType, Long ownerId, DocumentKind kind);

    long countByOwnerTypeAndOwnerId(OwnerType ownerType, Long ownerId);

    /** [ownerId, count] for each owner in ownerIds that has documents — one grouped query instead of one per owner. */
    @Query("""
            select d.ownerId, count(d) from Document d
            where d.ownerType = :ownerType and d.ownerId in :ownerIds
            group by d.ownerId
            """)
    List<Object[]> countByOwnerIds(@Param("ownerType") OwnerType ownerType, @Param("ownerIds") Collection<Long> ownerIds);
}
