package com.example.rentalroom.tenant;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.tenant.dto.TenantRequest;
import com.example.rentalroom.tenant.dto.TenantResponse;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TenantService {

    private final TenantRepository tenantRepository;

    public TenantService(TenantRepository tenantRepository) {
        this.tenantRepository = tenantRepository;
    }

    @Transactional(readOnly = true)
    public List<TenantResponse> findAll() {
        return tenantRepository.findAllByOrderByFullNameAsc().stream().map(this::toResponse).toList();
    }

    @Transactional
    public TenantResponse create(TenantRequest request) {
        Tenant tenant = tenantRepository.save(
                new Tenant(normalizeName(request.fullName()), request.phone(), request.idNumber()));
        return toResponse(tenant);
    }

    @Transactional
    public TenantResponse update(Long id, TenantRequest request) {
        Tenant tenant = getEntity(id);
        tenant.update(normalizeName(request.fullName()), request.phone(), request.idNumber());
        return toResponse(tenant);
    }

    /** Names are stored in uppercase (like room codes), Vietnamese diacritics included: "Trần" -> "TRẦN". */
    private String normalizeName(String fullName) {
        return fullName.trim().toUpperCase(Locale.ROOT);
    }

    @Transactional
    public void delete(Long id) {
        tenantRepository.delete(getEntity(id));
    }

    @Transactional(readOnly = true)
    public Tenant getEntity(Long id) {
        return tenantRepository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("Không tìm thấy người thuê"));
    }

    private TenantResponse toResponse(Tenant tenant) {
        return new TenantResponse(tenant.getId(), tenant.getFullName(), tenant.getPhone(), tenant.getIdNumber());
    }
}
