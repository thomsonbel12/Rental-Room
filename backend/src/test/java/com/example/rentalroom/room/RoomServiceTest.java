package com.example.rentalroom.room;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.tuple;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.contract.ContractRepository;
import com.example.rentalroom.invoice.InvoiceRepository;
import com.example.rentalroom.invoice.InvoiceStatus;
import com.example.rentalroom.room.dto.RoomRequest;
import com.example.rentalroom.room.dto.RoomResponse;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class RoomServiceTest {

    @Mock
    RoomRepository roomRepository;

    @Mock
    ContractRepository contractRepository;

    @Mock
    InvoiceRepository invoiceRepository;

    @InjectMocks
    RoomService roomService;

    @Test
    void listsRoomsWithOccupancyAndDebt() {
        when(roomRepository.findAllByOrderByCodeAsc())
                .thenReturn(List.of(roomWithId(1L, "P101"), roomWithId(2L, "P102"), roomWithId(3L, "P103")));
        // P102 đang có hợp đồng; P103 còn hoá đơn chưa thu
        when(contractRepository.existsByActiveRoomId(anyLong())).thenAnswer(call -> call.getArgument(0).equals(2L));
        when(invoiceRepository.existsByRoomIdAndStatus(anyLong(), eq(InvoiceStatus.UNPAID)))
                .thenAnswer(call -> call.getArgument(0).equals(3L));

        List<RoomResponse> rooms = roomService.findAll();

        assertThat(rooms).extracting(RoomResponse::code, RoomResponse::occupied, RoomResponse::hasDebt)
                .containsExactly(tuple("P101", false, false), tuple("P102", true, false), tuple("P103", false, true));
    }

    private static Room roomWithId(Long id, String code) {
        Room room = new Room(code, 2_000_000, null);
        ReflectionTestUtils.setField(room, "id", id);
        return room;
    }

    @Test
    void createNormalizesCode() {
        when(roomRepository.save(any(Room.class))).thenAnswer(invocation -> invocation.getArgument(0));

        roomService.create(new RoomRequest(" p101 ", 2_000_000, null));

        ArgumentCaptor<Room> saved = ArgumentCaptor.forClass(Room.class);
        verify(roomRepository).save(saved.capture());
        assertThat(saved.getValue().getCode()).isEqualTo("P101");
    }

    @Test
    void createRejectsDuplicateCodeIgnoringCase() {
        when(roomRepository.existsByCode("P101")).thenReturn(true);

        assertThatThrownBy(() -> roomService.create(new RoomRequest("p101", 2_000_000, null)))
                .isInstanceOfSatisfying(BusinessException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(e.getMessage()).isEqualTo("Mã phòng P101 đã tồn tại");
                });
        verify(roomRepository, never()).save(any());
    }

    @Test
    void updateRejectsCodeOfAnotherRoom() {
        when(roomRepository.findById(1L)).thenReturn(Optional.of(new Room("P100", 1_000_000, null)));
        when(roomRepository.existsByCodeAndIdNot("P101", 1L)).thenReturn(true);

        assertThatThrownBy(() -> roomService.update(1L, new RoomRequest("p101", 2_000_000, null)))
                .isInstanceOfSatisfying(BusinessException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(e.getMessage()).isEqualTo("Mã phòng P101 đã tồn tại");
                });
    }
}
