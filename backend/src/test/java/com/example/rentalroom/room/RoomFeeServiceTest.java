package com.example.rentalroom.room;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.example.rentalroom.billing.FeeItem;
import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.room.dto.RoomFeesRequest;
import com.example.rentalroom.room.dto.RoomRequest;
import com.example.rentalroom.room.dto.RoomResponse;
import com.example.rentalroom.settings.dto.FixedFeeRequest;
import jakarta.persistence.EntityManager;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

/** Real H2 database (rolled back after each test): the fee list is replaced as a whole. */
@SpringBootTest
@Transactional
class RoomFeeServiceTest {

    @Autowired
    RoomFeeService roomFeeService;

    @Autowired
    RoomService roomService;

    @Autowired
    RoomFeeRepository roomFeeRepository;

    @Autowired
    EntityManager entityManager;

    private RoomResponse createRoom(String code) {
        return roomService.create(new RoomRequest(code, 2_500_000, null));
    }

    @Test
    void newRoomHasNoFees() {
        RoomResponse room = createRoom("P101");

        assertThat(roomFeeService.list(room.id())).isEmpty();
    }

    @Test
    void replaceKeepsOrderAndTrimsNames() {
        RoomResponse room = createRoom("P101");

        List<FeeItem> saved = roomFeeService.replace(room.id(), new RoomFeesRequest(List.of(
                new FixedFeeRequest(" Máy lạnh ", 200_000),
                new FixedFeeRequest("Chỗ để xe", 100_000))));

        assertThat(saved).containsExactly(new FeeItem("Máy lạnh", 200_000), new FeeItem("Chỗ để xe", 100_000));
        assertThat(roomFeeService.list(room.id())).isEqualTo(saved);
    }

    @Test
    void replaceOnlyTouchesThatRoom() {
        RoomResponse room = createRoom("P101");
        RoomResponse other = createRoom("P102");
        roomFeeService.replace(other.id(), new RoomFeesRequest(List.of(new FixedFeeRequest("Gửi xe", 50_000))));

        roomFeeService.replace(room.id(), new RoomFeesRequest(List.of(new FixedFeeRequest("Máy lạnh", 200_000))));
        roomFeeService.replace(room.id(), new RoomFeesRequest(List.of()));

        assertThat(roomFeeService.list(room.id())).isEmpty();
        assertThat(roomFeeService.list(other.id())).containsExactly(new FeeItem("Gửi xe", 50_000));
    }

    @Test
    void unknownRoomThrowsNotFound() {
        assertThatThrownBy(() -> roomFeeService.list(999_999L))
                .isInstanceOf(BusinessException.class)
                .hasMessage("Không tìm thấy phòng");
        assertThatThrownBy(() -> roomFeeService.replace(999_999L, new RoomFeesRequest(List.of())))
                .isInstanceOf(BusinessException.class)
                .hasMessage("Không tìm thấy phòng");
    }

    @Test
    void deletingRoomRemovesItsFees() {
        RoomResponse room = createRoom("P101");
        roomFeeService.replace(room.id(), new RoomFeesRequest(List.of(new FixedFeeRequest("Máy lạnh", 200_000))));
        entityManager.flush();

        roomService.delete(room.id());
        entityManager.flush();
        entityManager.clear();

        assertThat(roomFeeRepository.findAllByRoomIdOrderByPositionAsc(room.id())).isEmpty();
    }
}
