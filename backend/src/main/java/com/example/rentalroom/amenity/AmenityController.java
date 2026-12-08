package com.example.rentalroom.amenity;

import com.example.rentalroom.amenity.dto.AmenityRequest;
import com.example.rentalroom.amenity.dto.AmenityResponse;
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
@RequestMapping("/api/amenities")
public class AmenityController {

    private final AmenityService amenityService;

    public AmenityController(AmenityService amenityService) {
        this.amenityService = amenityService;
    }

    @GetMapping
    public List<AmenityResponse> list() {
        return amenityService.list();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AmenityResponse create(@Valid @RequestBody AmenityRequest request) {
        return amenityService.create(request);
    }

    @PutMapping("/{id}")
    public AmenityResponse rename(@PathVariable Long id, @Valid @RequestBody AmenityRequest request) {
        return amenityService.rename(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        amenityService.delete(id);
    }
}
