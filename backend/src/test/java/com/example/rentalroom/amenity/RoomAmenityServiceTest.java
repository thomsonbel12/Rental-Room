package com.example.rentalroom.amenity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.example.rentalroom.amenity.dto.AmenityRequest;
import com.example.rentalroom.amenity.dto.RoomAmenitiesRequest;
import com.example.rentalroom.amenity.dto.RoomAmenityItem;
import com.example.rentalroom.amenity.dto.RoomAmenityResponse;
import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.room.RoomService;
import com.example.rentalroom.room.dto.RoomRequest;
import jakarta.persistence.EntityManager;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

/** Real H2 database (rolled back after each test): the list of a room is replaced as a whole. */
@SpringBootTest
@Transactional
class RoomAmenityServiceTest {

    @Autowired
    RoomAmenityService roomAmenityService;

    @Autowired
    AmenityService amenityService;

    @Autowired
    RoomService roomService;

    @Autowired
    RoomAmenityRepository roomAmenityRepository;

    @Autowired
    EntityManager entityManager;

    private Long createRoom(String code) {
        return roomService.create(new RoomRequest(code, 2_000_000, null)).id();
    }

    private Long amenityId(String name) {
        return amenityService.create(new AmenityRequest(name)).id();
    }

    @Test
    void newRoomHasNoAmenities() {
        assertThat(roomAmenityService.list(createRoom("P101"))).isEmpty();
    }

    @Test
    void replaceKeepsOrderWithNames() {
        Long roomId = createRoom("P101");
        Long fan = amenityId("Quạt");
        Long desk = amenityId("Bàn");

        List<RoomAmenityResponse> saved = roomAmenityService.replace(roomId, new RoomAmenitiesRequest(List.of(
                new RoomAmenityItem(fan, 2, AmenityCondition.GOOD, "  Quạt trần "),
                new RoomAmenityItem(desk, 1, AmenityCondition.BROKEN, "  "))));

        assertThat(saved).containsExactly(
                new RoomAmenityResponse(fan, "Quạt", 2, AmenityCondition.GOOD, "Quạt trần"),
                new RoomAmenityResponse(desk, "Bàn", 1, AmenityCondition.BROKEN, null));
        assertThat(roomAmenityService.list(roomId)).isEqualTo(saved);
    }

    @Test
    void replaceOnlyTouchesThatRoom() {
        Long roomId = createRoom("P101");
        Long otherId = createRoom("P102");
        Long fan = amenityId("Quạt");
        roomAmenityService.replace(otherId, new RoomAmenitiesRequest(List.of(
                new RoomAmenityItem(fan, 1, AmenityCondition.GOOD, null))));
        roomAmenityService.replace(roomId, new RoomAmenitiesRequest(List.of(
                new RoomAmenityItem(fan, 1, AmenityCondition.GOOD, null))));

        roomAmenityService.replace(roomId, new RoomAmenitiesRequest(List.of()));

        assertThat(roomAmenityService.list(roomId)).isEmpty();
        assertThat(roomAmenityService.list(otherId)).hasSize(1);
    }

    @Test
    void shouldRejectSameAmenityTwice() {
        Long roomId = createRoom("P101");
        Long fan = amenityId("Quạt");

        assertThatThrownBy(() -> roomAmenityService.replace(roomId, new RoomAmenitiesRequest(List.of(
                new RoomAmenityItem(fan, 1, AmenityCondition.GOOD, null),
                new RoomAmenityItem(fan, 2, AmenityCondition.BROKEN, null)))))
                .isInstanceOf(BusinessException.class)
                .hasMessage("Mỗi nội thất chỉ chọn một lần trong phòng");
    }

    @Test
    void unknownRoomOrAmenityThrowsNotFound() {
        Long roomId = createRoom("P101");

        assertThatThrownBy(() -> roomAmenityService.list(999_999L))
                .isInstanceOf(BusinessException.class)
                .hasMessage("Không tìm thấy phòng");
        assertThatThrownBy(() -> roomAmenityService.replace(roomId, new RoomAmenitiesRequest(List.of(
                new RoomAmenityItem(999_999L, 1, AmenityCondition.GOOD, null)))))
                .isInstanceOf(BusinessException.class)
                .hasMessage("Không tìm thấy nội thất");
    }

    @Test
    void deletingRoomRemovesItsAmenities() {
        Long roomId = createRoom("P101");
        roomAmenityService.replace(roomId, new RoomAmenitiesRequest(List.of(
                new RoomAmenityItem(amenityId("Quạt"), 1, AmenityCondition.GOOD, null))));
        entityManager.flush();

        roomService.delete(roomId);
        entityManager.flush();
        entityManager.clear();

        assertThat(roomAmenityRepository.findAllByRoomIdOrderByPositionAsc(roomId)).isEmpty();
    }
}
