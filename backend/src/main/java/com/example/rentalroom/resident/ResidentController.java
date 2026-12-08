package com.example.rentalroom.resident;

import com.example.rentalroom.resident.dto.ResidentResponse;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/residents")
public class ResidentController {

    private final ResidentService residentService;

    public ResidentController(ResidentService residentService) {
        this.residentService = residentService;
    }

    /** Everyone living here now, with room, role, move-in date and vehicle count. */
    @GetMapping
    public List<ResidentResponse> list() {
        return residentService.list();
    }
}
