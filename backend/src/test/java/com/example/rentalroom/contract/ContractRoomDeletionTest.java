package com.example.rentalroom.contract;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.rentalroom.room.Room;
import com.example.rentalroom.room.RoomRepository;
import com.example.rentalroom.tenant.Tenant;
import com.example.rentalroom.tenant.TenantRepository;
import java.time.LocalDate;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Needs the real database (foreign key), so this is a full @SpringBootTest and is
 * deliberately NOT @Transactional: the FK violation must really happen on commit.
 */
@SpringBootTest
@AutoConfigureMockMvc
class ContractRoomDeletionTest {

    @Autowired
    MockMvc mockMvc;

    @Autowired
    ContractRepository contractRepository;

    @Autowired
    RoomRepository roomRepository;

    @Autowired
    TenantRepository tenantRepository;

    @AfterEach
    void cleanUp() {
        contractRepository.deleteAll();
        roomRepository.deleteAll();
        tenantRepository.deleteAll();
    }

    @Test
    void deletingRoomWithContractReturns409() throws Exception {
        Room room = roomRepository.save(new Room("P901", 2_500_000, null));
        Tenant tenant = tenantRepository.save(new Tenant("Nguyễn Văn A", "0901234567", null));
        contractRepository.save(new Contract(room, tenant, LocalDate.of(2026, 12, 1), 2_500_000, 0, 0, 0, null));

        mockMvc.perform(delete("/api/rooms/" + room.getId()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").exists());
    }
}
