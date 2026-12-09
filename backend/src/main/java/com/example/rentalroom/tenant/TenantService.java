package com.example.rentalroom.tenant;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.document.DocumentService;
import com.example.rentalroom.document.OwnerType;
import com.example.rentalroom.tenant.dto.TenantRequest;
import com.example.rentalroom.tenant.dto.TenantResponse;
import com.example.rentalroom.vehicle.VehicleRepository;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TenantService {

    private final TenantRepository tenantRepository;
    private final VehicleRepository vehicleRepository;
    private final DocumentService documentService;

    public TenantService(TenantRepository tenantRepository, VehicleRepository vehicleRepository,
            DocumentService documentService) {
        this.tenantRepository = tenantRepository;
        this.vehicleRepository = vehicleRepository;
        this.documentService = documentService;
    }

    @Transactional(readOnly = true)
    public List<TenantResponse> findAll() {
        return tenantRepository.findAllByOrderByFullNameAsc().stream().map(this::toResponse).toList();
    }

    @Transactional
    public TenantResponse create(TenantRequest request) {
        Tenant tenant = new Tenant(normalizeName(request.fullName()), request.phone(), request.idNumber());
        applyResidence(tenant, request);
        return toResponse(tenantRepository.save(tenant));
    }

    @Transactional
    public TenantResponse update(Long id, TenantRequest request) {
        Tenant tenant = getEntity(id);
        tenant.update(normalizeName(request.fullName()), request.phone(), request.idNumber());
        applyResidence(tenant, request);
        return toResponse(tenant);
    }

    /** Names are stored in uppercase (like room codes), Vietnamese diacritics included: "Trần" -> "TRẦN". */
    private String normalizeName(String fullName) {
        return fullName.trim().toUpperCase(Locale.ROOT);
    }

    /** Optional fields: blank becomes null. */
    private void applyResidence(Tenant tenant, TenantRequest request) {
        tenant.updateResidence(blankToNull(request.hometown()), request.temporaryResidenceUntil());
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    /**
     * The tenant's vehicles are deleted with them (ON DELETE CASCADE in V15), and so are their documents
     * (rows now, files after commit). A tenant with contracts is refused by the foreign key (409) and then
     * nothing is deleted. deleteAllFor first takes the tenant's row lock (the one uploads take), so an upload in
     * progress finishes before the documents are listed and cannot leave an orphan row / file behind.
     */
    @Transactional
    public void delete(Long id) {
        Tenant tenant = getEntity(id);
        documentService.deleteAllFor(OwnerType.TENANT, id);
        tenantRepository.delete(tenant);
    }

    @Transactional(readOnly = true)
    public Tenant getEntity(Long id) {
        return tenantRepository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("Không tìm thấy người thuê"));
    }

    private TenantResponse toResponse(Tenant tenant) {
        int vehicleCount = tenant.getId() == null ? 0 : (int) vehicleRepository.countByTenantId(tenant.getId());
        return new TenantResponse(tenant.getId(), tenant.getFullName(), tenant.getPhone(), tenant.getIdNumber(),
                tenant.getHometown(), tenant.getTemporaryResidenceUntil(), vehicleCount);
    }
}
