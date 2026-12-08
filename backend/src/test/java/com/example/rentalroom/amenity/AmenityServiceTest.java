package com.example.rentalroom.amenity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.example.rentalroom.amenity.dto.AmenityRequest;
import com.example.rentalroom.amenity.dto.AmenityResponse;
import com.example.rentalroom.amenity.dto.RoomAmenitiesRequest;
import com.example.rentalroom.amenity.dto.RoomAmenityItem;
import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.room.RoomService;
import com.example.rentalroom.room.dto.RoomRequest;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;

/** Real H2 database + Flyway seed (rolled back after each test). */
@SpringBootTest
@Transactional
class AmenityServiceTest {

    @Autowired
    AmenityService amenityService;

    @Autowired
    RoomAmenityService roomAmenityService;

    @Autowired
    RoomService roomService;

    @Test
    void listsSeededAmenitiesInOrder() {
        assertThat(amenityService.list()).extracting(AmenityResponse::name)
                .containsExactly("Máy lạnh", "Máy nước nóng", "Tủ lạnh", "Giường", "Tủ quần áo");
    }

    @Test
    void createTrimsName() {
        AmenityResponse created = amenityService.create(new AmenityRequest("  Bàn học "));

        assertThat(created.name()).isEqualTo("Bàn học");
        assertThat(amenityService.list()).extracting(AmenityResponse::name).contains("Bàn học");
    }

    @Test
    void shouldRejectDuplicateName() {
        assertThatThrownBy(() -> amenityService.create(new AmenityRequest("Máy lạnh")))
                .isInstanceOf(BusinessException.class)
                .hasMessage("Nội thất \"Máy lạnh\" đã có trong danh mục")
                .extracting(e -> ((BusinessException) e).getStatus()).isEqualTo(HttpStatus.CONFLICT);
    }

    @Test
    void renameKeepsIdAndRejectsDuplicate() {
        AmenityResponse desk = amenityService.create(new AmenityRequest("Bàn"));

        AmenityResponse renamed = amenityService.rename(desk.id(), new AmenityRequest("Bàn học"));

        assertThat(renamed).isEqualTo(new AmenityResponse(desk.id(), "Bàn học"));
        assertThat(amenityService.rename(desk.id(), new AmenityRequest("Bàn học")).name()).isEqualTo("Bàn học");
        assertThatThrownBy(() -> amenityService.rename(desk.id(), new AmenityRequest("Giường")))
                .isInstanceOf(BusinessException.class)
                .hasMessage("Nội thất \"Giường\" đã có trong danh mục");
    }

    @Test
    void deletesUnusedAmenity() {
        AmenityResponse desk = amenityService.create(new AmenityRequest("Bàn"));

        amenityService.delete(desk.id());

        assertThat(amenityService.list()).extracting(AmenityResponse::name).doesNotContain("Bàn");
    }

    @Test
    void shouldRejectDeletingAmenityUsedByRoom() {
        AmenityResponse desk = amenityService.create(new AmenityRequest("Bàn"));
        Long roomId = roomService.create(new RoomRequest("P101", 2_000_000, null)).id();
        roomAmenityService.replace(roomId, new RoomAmenitiesRequest(List.of(
                new RoomAmenityItem(desk.id(), 1, AmenityCondition.GOOD, null))));

        assertThatThrownBy(() -> amenityService.delete(desk.id()))
                .isInstanceOf(BusinessException.class)
                .hasMessage("Nội thất đang có trong phòng, không thể xoá")
                .extracting(e -> ((BusinessException) e).getStatus()).isEqualTo(HttpStatus.CONFLICT);
    }

    @Test
    void unknownAmenityThrowsNotFound() {
        assertThatThrownBy(() -> amenityService.rename(999_999L, new AmenityRequest("X")))
                .isInstanceOf(BusinessException.class)
                .hasMessage("Không tìm thấy nội thất");
        assertThatThrownBy(() -> amenityService.delete(999_999L))
                .isInstanceOf(BusinessException.class)
                .hasMessage("Không tìm thấy nội thất");
    }
}
