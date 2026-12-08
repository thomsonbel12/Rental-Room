package com.example.rentalroom.room;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.contract.ContractRepository;
import com.example.rentalroom.invoice.InvoiceRepository;
import com.example.rentalroom.invoice.InvoiceStatus;
import com.example.rentalroom.room.dto.RoomRequest;
import com.example.rentalroom.room.dto.RoomResponse;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RoomService {

    private final RoomRepository roomRepository;
    private final ContractRepository contractRepository;
    private final InvoiceRepository invoiceRepository;

    public RoomService(RoomRepository roomRepository, ContractRepository contractRepository,
            InvoiceRepository invoiceRepository) {
        this.roomRepository = roomRepository;
        this.contractRepository = contractRepository;
        this.invoiceRepository = invoiceRepository;
    }

    @Transactional(readOnly = true)
    public List<RoomResponse> findAll() {
        return roomRepository.findAllByOrderByCodeAsc().stream().map(this::toResponse).toList();
    }

    @Transactional
    public RoomResponse create(RoomRequest request) {
        String code = normalizeCode(request.code());
        if (roomRepository.existsByCode(code)) {
            throw duplicateCode(code);
        }
        Room room = roomRepository.save(new Room(code, request.monthlyRent(), request.note()));
        return toResponse(room);
    }

    @Transactional
    public RoomResponse update(Long id, RoomRequest request) {
        Room room = getEntity(id);
        String code = normalizeCode(request.code());
        if (roomRepository.existsByCodeAndIdNot(code, id)) {
            throw duplicateCode(code);
        }
        room.update(code, request.monthlyRent(), request.note());
        return toResponse(room);
    }

    @Transactional
    public void delete(Long id) {
        roomRepository.delete(getEntity(id));
    }

    @Transactional(readOnly = true)
    public Room getEntity(Long id) {
        return roomRepository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("Không tìm thấy phòng"));
    }

    private String normalizeCode(String code) {
        return code.trim().toUpperCase(Locale.ROOT);
    }

    private BusinessException duplicateCode(String code) {
        return BusinessException.conflict("Mã phòng " + code + " đã tồn tại");
    }

    private RoomResponse toResponse(Room room) {
        boolean occupied = room.getId() != null && contractRepository.existsByActiveRoomId(room.getId());
        boolean hasDebt = room.getId() != null
                && invoiceRepository.existsByRoomIdAndStatus(room.getId(), InvoiceStatus.UNPAID);
        return new RoomResponse(room.getId(), room.getCode(), room.getMonthlyRent(), room.getNote(), occupied, hasDebt);
    }
}
