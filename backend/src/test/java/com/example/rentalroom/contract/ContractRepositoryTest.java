package com.example.rentalroom.contract;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.example.rentalroom.room.Room;
import com.example.rentalroom.room.RoomRepository;
import com.example.rentalroom.tenant.Tenant;
import com.example.rentalroom.tenant.TenantRepository;
import java.time.LocalDate;
import java.time.YearMonth;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.dao.DataIntegrityViolationException;

@DataJpaTest
class ContractRepositoryTest {

    @Autowired
    ContractRepository contractRepository;

    @Autowired
    RoomRepository roomRepository;

    @Autowired
    TenantRepository tenantRepository;

    @Test
    void databaseRejectsTwoActiveContractsForSameRoom() {
        Room room = roomRepository.save(new Room("P101", 2_500_000, null));
        Tenant tenant = tenantRepository.save(new Tenant("Nguyễn Văn A", "0901234567", null));
        contractRepository.saveAndFlush(
                new Contract(room, tenant, LocalDate.of(2026, 1, 1), 2_500_000, 0, 0, 0, null));

        Contract second = new Contract(room, tenant, LocalDate.of(2026, 6, 1), 2_500_000, 0, 0, 0, null);

        assertThatThrownBy(() -> contractRepository.saveAndFlush(second))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void allowsNewActiveContractAfterPreviousEnded() {
        Room room = roomRepository.save(new Room("P101", 2_500_000, null));
        Tenant tenant = tenantRepository.save(new Tenant("Nguyễn Văn A", "0901234567", null));
        Contract first = new Contract(room, tenant, LocalDate.of(2026, 1, 1), 2_500_000, 0, 0, 0, null);
        first.end(LocalDate.of(2026, 5, 31));
        contractRepository.saveAndFlush(first);

        contractRepository.saveAndFlush(
                new Contract(room, tenant, LocalDate.of(2026, 6, 1), 2_500_000, 0, 0, 0, null));

        assertThat(contractRepository.existsByActiveRoomId(room.getId())).isTrue();
    }

    @Test
    void findOverlappingCoversPartialMonths() {
        Room room = roomRepository.save(new Room("P101", 2_500_000, null));
        Tenant tenant = tenantRepository.save(new Tenant("Nguyễn Văn A", "0901234567", null));
        Contract contract = new Contract(room, tenant, LocalDate.of(2026, 10, 15), 2_500_000, 0, 0, 0, null);
        contract.end(LocalDate.of(2026, 12, 10));
        contractRepository.saveAndFlush(contract);

        assertThat(contractRepository.findOverlapping(
                room.getId(), LocalDate.of(2026, 12, 31), LocalDate.of(2026, 12, 1))).hasSize(1);
        assertThat(contractRepository.findOverlapping(
                room.getId(), LocalDate.of(2027, 1, 31), LocalDate.of(2027, 1, 1))).isEmpty();
        assertThat(contractRepository.findOverlapping(
                room.getId(), LocalDate.of(2026, 9, 30), LocalDate.of(2026, 9, 1))).isEmpty();
    }

    @Test
    void findOverlappingIncludesOpenEndedContract() {
        Room room = roomRepository.save(new Room("P101", 2_500_000, null));
        Tenant tenant = tenantRepository.save(new Tenant("Nguyễn Văn A", "0901234567", null));
        contractRepository.saveAndFlush(
                new Contract(room, tenant, LocalDate.of(2026, 10, 15), 2_500_000, 0, 0, 0, null));

        assertThat(contractRepository.findOverlapping(
                room.getId(), LocalDate.of(2027, 3, 31), LocalDate.of(2027, 3, 1))).hasSize(1);
    }
}
