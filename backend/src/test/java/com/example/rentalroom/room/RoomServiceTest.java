package com.example.rentalroom.room;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.room.dto.RoomRequest;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

@ExtendWith(MockitoExtension.class)
class RoomServiceTest {

    @Mock
    RoomRepository roomRepository;

    @InjectMocks
    RoomService roomService;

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
