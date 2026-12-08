package com.example.rentalroom.amenity;

import com.example.rentalroom.amenity.dto.RoomAmenitiesRequest;
import com.example.rentalroom.amenity.dto.RoomAmenityItem;
import com.example.rentalroom.amenity.dto.RoomAmenityResponse;
import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.room.RoomRepository;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Furniture of one room (shown on the room detail page). Carries no money. */
@Service
public class RoomAmenityService {

    private final RoomRepository roomRepository;
    private final AmenityRepository amenityRepository;
    private final RoomAmenityRepository roomAmenityRepository;

    public RoomAmenityService(RoomRepository roomRepository, AmenityRepository amenityRepository,
            RoomAmenityRepository roomAmenityRepository) {
        this.roomRepository = roomRepository;
        this.amenityRepository = amenityRepository;
        this.roomAmenityRepository = roomAmenityRepository;
    }

    @Transactional(readOnly = true)
    public List<RoomAmenityResponse> list(Long roomId) {
        requireRoom(roomId);
        return roomAmenityRepository.findAllByRoomIdOrderByPositionAsc(roomId).stream()
                .map(this::toResponse)
                .toList();
    }

    /** Replaces the whole list of the room, keeping the order of the request. */
    @Transactional
    public List<RoomAmenityResponse> replace(Long roomId, RoomAmenitiesRequest request) {
        requireRoom(roomId);
        List<RoomAmenityItem> items = request.items();

        Set<Long> seen = new HashSet<>();
        for (RoomAmenityItem item : items) {
            if (!seen.add(item.amenityId())) {
                throw BusinessException.badRequest("Mỗi nội thất chỉ chọn một lần trong phòng");
            }
        }

        List<RoomAmenity> rows = new ArrayList<>();
        for (int i = 0; i < items.size(); i++) {
            RoomAmenityItem item = items.get(i);
            Amenity amenity = amenityRepository.findById(item.amenityId())
                    .orElseThrow(() -> BusinessException.notFound("Không tìm thấy nội thất"));
            rows.add(new RoomAmenity(roomId, amenity, item.quantity(), item.condition(), blankToNull(item.note()), i));
        }

        roomAmenityRepository.deleteAllByRoomId(roomId);
        return roomAmenityRepository.saveAll(rows).stream().map(this::toResponse).toList();
    }

    private void requireRoom(Long roomId) {
        if (!roomRepository.existsById(roomId)) {
            throw BusinessException.notFound("Không tìm thấy phòng");
        }
    }

    private static String blankToNull(String note) {
        return note == null || note.isBlank() ? null : note.trim();
    }

    private RoomAmenityResponse toResponse(RoomAmenity row) {
        return new RoomAmenityResponse(row.getAmenity().getId(), row.getAmenity().getName(), row.getQuantity(),
                row.getCondition(), row.getNote());
    }
}
