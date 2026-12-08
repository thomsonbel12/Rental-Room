package com.example.rentalroom.room;

import com.example.rentalroom.billing.FeeItem;
import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.room.dto.RoomFeesRequest;
import com.example.rentalroom.settings.dto.FixedFeeRequest;
import java.util.List;
import java.util.stream.IntStream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Fees of one room (air conditioner, parking...). Invoices add them after the shared fixed fees. */
@Service
public class RoomFeeService {

    private final RoomRepository roomRepository;
    private final RoomFeeRepository roomFeeRepository;

    public RoomFeeService(RoomRepository roomRepository, RoomFeeRepository roomFeeRepository) {
        this.roomRepository = roomRepository;
        this.roomFeeRepository = roomFeeRepository;
    }

    @Transactional(readOnly = true)
    public List<FeeItem> list(Long roomId) {
        requireRoom(roomId);
        return feesOf(roomId);
    }

    /** Replaces the whole fee list of the room, keeping the order of the request. */
    @Transactional
    public List<FeeItem> replace(Long roomId, RoomFeesRequest request) {
        requireRoom(roomId);
        roomFeeRepository.deleteAllByRoomId(roomId);
        List<FixedFeeRequest> fees = request.fees();
        roomFeeRepository.saveAll(IntStream.range(0, fees.size())
                .mapToObj(i -> new RoomFee(roomId, fees.get(i).name().trim(), fees.get(i).amount(), i))
                .toList());
        return feesOf(roomId);
    }

    /** No room check: used while generating invoices, where the room is already loaded. */
    @Transactional(readOnly = true)
    public List<FeeItem> feesOf(Long roomId) {
        return roomFeeRepository.findAllByRoomIdOrderByPositionAsc(roomId).stream()
                .map(fee -> new FeeItem(fee.getName(), fee.getAmount()))
                .toList();
    }

    private void requireRoom(Long roomId) {
        if (!roomRepository.existsById(roomId)) {
            throw BusinessException.notFound("Không tìm thấy phòng");
        }
    }
}
