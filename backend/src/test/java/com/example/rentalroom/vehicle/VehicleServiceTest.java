package com.example.rentalroom.vehicle;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.tuple;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.tenant.TenantService;
import com.example.rentalroom.tenant.dto.TenantRequest;
import com.example.rentalroom.tenant.dto.TenantResponse;
import com.example.rentalroom.vehicle.dto.VehicleRequest;
import com.example.rentalroom.vehicle.dto.VehicleResponse;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;

/** Real H2 database (rolled back after each test): deleting a tenant relies on the FK cascade. */
@SpringBootTest
@Transactional
class VehicleServiceTest {

    @Autowired
    VehicleService vehicleService;

    @Autowired
    TenantService tenantService;

    @Autowired
    VehicleRepository vehicleRepository;

    @Autowired
    EntityManager entityManager;

    private Long tenant(String name) {
        return tenantService.create(new TenantRequest(name, "0901234567", null)).id();
    }

    private VehicleResponse motorbike(Long tenantId, String plate, long fee) {
        return vehicleService.create(tenantId, new VehicleRequest(VehicleType.MOTORBIKE, plate, fee, null));
    }

    @Test
    void createsVehicleWithUppercasePlate() {
        Long tenantId = tenant("An");

        VehicleResponse created = vehicleService.create(tenantId,
                new VehicleRequest(VehicleType.MOTORBIKE, " 59-x1 123.45 ", 100_000, "  Xe đỏ "));

        assertThat(created.id()).isNotNull();
        assertThat(created).isEqualTo(new VehicleResponse(created.id(), tenantId, VehicleType.MOTORBIKE,
                "59-X1 123.45", 100_000, "Xe đỏ"));
    }

    @Test
    void blankPlateBecomesNull() {
        Long tenantId = tenant("An");

        VehicleResponse created = vehicleService.create(tenantId,
                new VehicleRequest(VehicleType.BICYCLE, "  ", 0, ""));

        assertThat(created.plate()).isNull();
        assertThat(created.note()).isNull();
    }

    @Test
    void listsVehiclesOfOneTenant() {
        Long an = tenant("An");
        Long binh = tenant("Bình");
        VehicleResponse first = motorbike(an, "59X1-111.11", 100_000);
        motorbike(binh, "59X1-222.22", 100_000);
        VehicleResponse second = motorbike(an, "59X1-333.33", 50_000);

        assertThat(vehicleService.list(an)).extracting(VehicleResponse::id)
                .containsExactly(first.id(), second.id());
    }

    @Test
    void listOfMissingTenantIsNotFound() {
        assertThatThrownBy(() -> vehicleService.list(999_999L))
                .isInstanceOfSatisfying(BusinessException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.NOT_FOUND);
                    assertThat(e.getMessage()).isEqualTo("Không tìm thấy người thuê");
                });
    }

    @Test
    void updateAndDelete() {
        Long tenantId = tenant("An");
        VehicleResponse created = motorbike(tenantId, "59X1-111.11", 100_000);

        VehicleResponse updated = vehicleService.update(created.id(),
                new VehicleRequest(VehicleType.CAR, "51f-123.45", 1_200_000, "Ô tô"));

        assertThat(updated).isEqualTo(new VehicleResponse(created.id(), tenantId, VehicleType.CAR,
                "51F-123.45", 1_200_000, "Ô tô"));
        assertThat(vehicleService.list(tenantId)).containsExactly(updated);

        vehicleService.delete(created.id());

        assertThat(vehicleService.list(tenantId)).isEmpty();
    }

    @Test
    void updateOrDeleteMissingVehicleIsNotFound() {
        VehicleRequest request = new VehicleRequest(VehicleType.OTHER, null, 0, null);

        assertThatThrownBy(() -> vehicleService.update(999_999L, request))
                .isInstanceOf(BusinessException.class).hasMessage("Không tìm thấy xe");
        assertThatThrownBy(() -> vehicleService.delete(999_999L))
                .isInstanceOf(BusinessException.class).hasMessage("Không tìm thấy xe");
    }

    @Test
    void deletingTenantDeletesVehicles() {
        Long tenantId = tenant("An");
        motorbike(tenantId, "59X1-111.11", 100_000);
        motorbike(tenantId, null, 0);

        tenantService.delete(tenantId);
        entityManager.flush();
        entityManager.clear();

        assertThat(vehicleRepository.findAllByTenantIdOrderByIdAsc(tenantId)).isEmpty();
    }

    @Test
    void tenantResponseCountsVehicles() {
        Long an = tenant("An");
        Long binh = tenant("Bình");
        motorbike(an, "59X1-111.11", 100_000);
        motorbike(an, null, 0);

        assertThat(tenantService.findAll())
                .filteredOn(t -> t.id().equals(an) || t.id().equals(binh))
                .extracting(TenantResponse::fullName, TenantResponse::vehicleCount)
                .containsExactly(tuple("AN", 2), tuple("BÌNH", 0));
    }
}
