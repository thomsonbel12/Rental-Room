package com.example.rentalroom.amenity;

import com.example.rentalroom.amenity.dto.AmenityRequest;
import com.example.rentalroom.amenity.dto.AmenityResponse;
import com.example.rentalroom.common.BusinessException;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The shared furniture catalog edited in Settings. */
@Service
public class AmenityService {

    private final AmenityRepository amenityRepository;
    private final RoomAmenityRepository roomAmenityRepository;

    public AmenityService(AmenityRepository amenityRepository, RoomAmenityRepository roomAmenityRepository) {
        this.amenityRepository = amenityRepository;
        this.roomAmenityRepository = roomAmenityRepository;
    }

    @Transactional(readOnly = true)
    public List<AmenityResponse> list() {
        return amenityRepository.findAllByOrderByIdAsc().stream().map(this::toResponse).toList();
    }

    @Transactional
    public AmenityResponse create(AmenityRequest request) {
        String name = request.name().trim();
        if (amenityRepository.existsByName(name)) {
            throw duplicateName(name);
        }
        return toResponse(amenityRepository.save(new Amenity(name)));
    }

    @Transactional
    public AmenityResponse rename(Long id, AmenityRequest request) {
        Amenity amenity = getEntity(id);
        String name = request.name().trim();
        if (amenityRepository.existsByNameAndIdNot(name, id)) {
            throw duplicateName(name);
        }
        amenity.rename(name);
        return toResponse(amenity);
    }

    /** Only furniture that no room has can be removed from the catalog. */
    @Transactional
    public void delete(Long id) {
        Amenity amenity = getEntity(id);
        if (roomAmenityRepository.existsByAmenityId(id)) {
            throw BusinessException.conflict("Nội thất đang có trong phòng, không thể xoá");
        }
        amenityRepository.delete(amenity);
    }

    private Amenity getEntity(Long id) {
        return amenityRepository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("Không tìm thấy nội thất"));
    }

    private BusinessException duplicateName(String name) {
        return BusinessException.conflict("Nội thất \"" + name + "\" đã có trong danh mục");
    }

    private AmenityResponse toResponse(Amenity amenity) {
        return new AmenityResponse(amenity.getId(), amenity.getName());
    }
}
