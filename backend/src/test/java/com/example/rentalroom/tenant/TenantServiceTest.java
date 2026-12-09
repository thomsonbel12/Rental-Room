package com.example.rentalroom.tenant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.tenant.dto.TenantRequest;
import com.example.rentalroom.tenant.dto.TenantResponse;
import com.example.rentalroom.vehicle.VehicleRepository;
import java.time.LocalDate;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

@ExtendWith(MockitoExtension.class)
class TenantServiceTest {

    @Mock
    TenantRepository tenantRepository;

    @Mock
    VehicleRepository vehicleRepository;

    @Mock
    com.example.rentalroom.document.DocumentService documentService;

    @InjectMocks
    TenantService tenantService;

    @Test
    void createTrimsAndUppercasesFullName() {
        when(tenantRepository.save(any(Tenant.class))).thenAnswer(invocation -> invocation.getArgument(0));

        tenantService.create(new TenantRequest("  Nguyễn Văn ễ ", "0901234567", null));

        ArgumentCaptor<Tenant> saved = ArgumentCaptor.forClass(Tenant.class);
        verify(tenantRepository).save(saved.capture());
        // chữ có dấu tiếng Việt cũng thành chữ hoa (ễ -> Ễ)
        assertThat(saved.getValue().getFullName()).isEqualTo("NGUYỄN VĂN Ễ");
    }

    @Test
    void updateTrimsAndUppercasesFullName() {
        Tenant tenant = new Tenant("Cũ", "0901234567", null);
        when(tenantRepository.findById(1L)).thenReturn(Optional.of(tenant));

        tenantService.update(1L, new TenantRequest(" Trần Thị B ", "0912345678", "012345678901"));

        assertThat(tenant.getFullName()).isEqualTo("TRẦN THỊ B");
        assertThat(tenant.getPhone()).isEqualTo("0912345678");
        assertThat(tenant.getIdNumber()).isEqualTo("012345678901");
    }

    @Test
    void storesResidenceFieldsNormalized() {
        when(tenantRepository.save(any(Tenant.class))).thenAnswer(invocation -> invocation.getArgument(0));

        TenantResponse created = tenantService.create(new TenantRequest("An", "0901234567", null,
                "  Thừa Thiên Huế ", LocalDate.of(2027, 6, 30)));

        assertThat(created.hometown()).isEqualTo("Thừa Thiên Huế");
        assertThat(created.temporaryResidenceUntil()).isEqualTo(LocalDate.of(2027, 6, 30));
    }

    @Test
    void blankOptionalFieldsBecomeNull() {
        Tenant tenant = new Tenant("An", "0901234567", null);
        when(tenantRepository.findById(1L)).thenReturn(Optional.of(tenant));

        TenantResponse updated = tenantService.update(1L, new TenantRequest("An", "0901234567", null, "  ", null));

        assertThat(updated.hometown()).isNull();
        assertThat(updated.temporaryResidenceUntil()).isNull();
    }

    @Test
    void getEntityThrowsNotFoundForMissingTenant() {
        when(tenantRepository.findById(999L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> tenantService.getEntity(999L))
                .isInstanceOfSatisfying(BusinessException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.NOT_FOUND);
                    assertThat(e.getMessage()).isEqualTo("Không tìm thấy người thuê");
                });
    }
}
