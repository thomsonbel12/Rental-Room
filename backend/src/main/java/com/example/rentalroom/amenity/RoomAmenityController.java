package com.example.rentalroom.amenity;

import com.example.rentalroom.amenity.dto.RoomAmenitiesRequest;
import com.example.rentalroom.amenity.dto.RoomAmenityResponse;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/rooms/{roomId}/amenities")
public class RoomAmenityController {

    private final RoomAmenityService roomAmenityService;

    public RoomAmenityController(RoomAmenityService roomAmenityService) {
        this.roomAmenityService = roomAmenityService;
    }

    @GetMapping
    public List<RoomAmenityResponse> list(@PathVariable Long roomId) {
        return roomAmenityService.list(roomId);
    }

    @PutMapping
    public List<RoomAmenityResponse> replace(@PathVariable Long roomId,
            @Valid @RequestBody RoomAmenitiesRequest request) {
        return roomAmenityService.replace(roomId, request);
    }
}
