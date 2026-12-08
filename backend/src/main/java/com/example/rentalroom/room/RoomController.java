package com.example.rentalroom.room;

import com.example.rentalroom.billing.FeeItem;
import com.example.rentalroom.room.dto.RoomFeesRequest;
import com.example.rentalroom.room.dto.RoomRequest;
import com.example.rentalroom.room.dto.RoomResponse;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/rooms")
public class RoomController {

    private final RoomService roomService;
    private final RoomFeeService roomFeeService;

    public RoomController(RoomService roomService, RoomFeeService roomFeeService) {
        this.roomService = roomService;
        this.roomFeeService = roomFeeService;
    }

    @GetMapping
    public List<RoomResponse> findAll() {
        return roomService.findAll();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public RoomResponse create(@Valid @RequestBody RoomRequest request) {
        return roomService.create(request);
    }

    @PutMapping("/{id}")
    public RoomResponse update(@PathVariable Long id, @Valid @RequestBody RoomRequest request) {
        return roomService.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        roomService.delete(id);
    }

    @GetMapping("/{id}/fees")
    public List<FeeItem> listFees(@PathVariable Long id) {
        return roomFeeService.list(id);
    }

    @PutMapping("/{id}/fees")
    public List<FeeItem> replaceFees(@PathVariable Long id, @Valid @RequestBody RoomFeesRequest request) {
        return roomFeeService.replace(id, request);
    }
}
