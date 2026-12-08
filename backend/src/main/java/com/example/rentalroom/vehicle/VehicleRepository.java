package com.example.rentalroom.vehicle;

import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface VehicleRepository extends JpaRepository<Vehicle, Long> {

    List<Vehicle> findAllByTenantIdOrderByIdAsc(Long tenantId);

    long countByTenantId(Long tenantId);

    /** Vehicles of all these tenants in one query. Do not call with an empty collection. */
    List<Vehicle> findAllByTenantIdInOrderByIdAsc(Collection<Long> tenantIds);

    /** Vehicle count per tenant in one query; tenants without vehicles get no row. Not with an empty collection. */
    @Query("""
            select new com.example.rentalroom.vehicle.TenantVehicleCount(v.tenantId, count(v))
            from Vehicle v
            where v.tenantId in :tenantIds
            group by v.tenantId
            """)
    List<TenantVehicleCount> countByTenantIds(@Param("tenantIds") Collection<Long> tenantIds);
}
