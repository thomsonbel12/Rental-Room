package com.example.rentalroom.contract;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.contract.dto.ContractResponse;
import com.example.rentalroom.contract.dto.CreateContractRequest;
import com.example.rentalroom.contract.dto.EndContractRequest;
import com.example.rentalroom.room.Room;
import com.example.rentalroom.room.RoomService;
import com.example.rentalroom.tenant.Tenant;
import com.example.rentalroom.tenant.TenantService;
import java.time.LocalDate;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class ContractServiceTest {

    @Mock
    ContractRepository contractRepository;

    @Mock
    RoomService roomService;

    @Mock
    TenantService tenantService;

    @InjectMocks
    ContractService contractService;

    private Room roomWithId(Long id, String code, long rent) {
        Room room = new Room(code, rent, null);
        ReflectionTestUtils.setField(room, "id", id);
        return room;
    }

    private Tenant tenantWithId(Long id) {
        Tenant tenant = new Tenant("Nguyễn Văn A", "0901234567", null);
        ReflectionTestUtils.setField(tenant, "id", id);
        return tenant;
    }

    @Test
    void rejectsSecondActiveContract() {
        when(roomService.getEntity(1L)).thenReturn(roomWithId(1L, "P101", 2_500_000));
        when(tenantService.getEntity(2L)).thenReturn(tenantWithId(2L));
        when(contractRepository.existsByActiveRoomId(1L)).thenReturn(true);

        CreateContractRequest request =
                new CreateContractRequest(1L, 2L, LocalDate.of(2026, 12, 1), null, 0, 0, 0);

        assertThatThrownBy(() -> contractService.create(request))
                .isInstanceOfSatisfying(BusinessException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(e.getMessage()).isEqualTo("Phòng P101 đang có hợp đồng hiệu lực");
                });
        verify(contractRepository, never()).save(any());
    }

    @Test
    void defaultsRentFromRoom() {
        when(roomService.getEntity(1L)).thenReturn(roomWithId(1L, "P101", 2_500_000));
        when(tenantService.getEntity(2L)).thenReturn(tenantWithId(2L));
        when(contractRepository.save(any(Contract.class))).thenAnswer(invocation -> invocation.getArgument(0));

        ContractResponse response = contractService.create(
                new CreateContractRequest(1L, 2L, LocalDate.of(2026, 12, 1), null, 1_000_000, 120, 45));

        assertThat(response.monthlyRent()).isEqualTo(2_500_000);
        assertThat(response.roomCode()).isEqualTo("P101");
        assertThat(response.tenantName()).isEqualTo("Nguyễn Văn A");
        assertThat(response.status()).isEqualTo(ContractStatus.ACTIVE);
        assertThat(response.startElectricity()).isEqualTo(120);
        assertThat(response.startWater()).isEqualTo(45);
    }

    @Test
    void keepsExplicitRent() {
        when(roomService.getEntity(1L)).thenReturn(roomWithId(1L, "P101", 2_500_000));
        when(tenantService.getEntity(2L)).thenReturn(tenantWithId(2L));
        when(contractRepository.save(any(Contract.class))).thenAnswer(invocation -> invocation.getArgument(0));

        ContractResponse response = contractService.create(
                new CreateContractRequest(1L, 2L, LocalDate.of(2026, 12, 1), 2_000_000L, 0, 0, 0));

        assertThat(response.monthlyRent()).isEqualTo(2_000_000);
    }

    private Contract activeContract(LocalDate startDate) {
        return new Contract(roomWithId(1L, "P101", 2_500_000), tenantWithId(2L), startDate, 2_500_000, 0, 0, 0);
    }

    @Test
    void endRejectsDateBeforeStart() {
        when(contractRepository.findById(10L)).thenReturn(Optional.of(activeContract(LocalDate.of(2026, 12, 1))));

        assertThatThrownBy(() -> contractService.end(10L, new EndContractRequest(LocalDate.of(2026, 11, 30))))
                .isInstanceOfSatisfying(BusinessException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(e.getMessage()).isEqualTo("Ngày kết thúc phải sau hoặc bằng ngày bắt đầu");
                });
    }

    @Test
    void endClearsActiveRoomId() {
        Contract contract = activeContract(LocalDate.of(2026, 12, 1));
        assertThat(contract.getActiveRoomId()).isEqualTo(1L);
        when(contractRepository.findById(10L)).thenReturn(Optional.of(contract));

        ContractResponse response = contractService.end(10L, new EndContractRequest(LocalDate.of(2026, 12, 31)));

        assertThat(contract.getStatus()).isEqualTo(ContractStatus.ENDED);
        assertThat(contract.getActiveRoomId()).isNull();
        assertThat(contract.getEndDate()).isEqualTo(LocalDate.of(2026, 12, 31));
        assertThat(response.status()).isEqualTo(ContractStatus.ENDED);
    }

    @Test
    void endRejectsAlreadyEndedContract() {
        Contract contract = activeContract(LocalDate.of(2026, 12, 1));
        contract.end(LocalDate.of(2026, 12, 31));
        when(contractRepository.findById(10L)).thenReturn(Optional.of(contract));

        assertThatThrownBy(() -> contractService.end(10L, new EndContractRequest(LocalDate.of(2027, 1, 5))))
                .isInstanceOfSatisfying(BusinessException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(e.getMessage()).isEqualTo("Hợp đồng đã kết thúc");
                });
    }

    @Test
    void endMissingContractReturns404() {
        when(contractRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> contractService.end(99L, new EndContractRequest(LocalDate.of(2026, 12, 31))))
                .isInstanceOfSatisfying(BusinessException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.NOT_FOUND);
                    assertThat(e.getMessage()).isEqualTo("Không tìm thấy hợp đồng");
                });
    }
}
