package com.example.rentalroom.contract;

import com.example.rentalroom.contract.dto.ContractResponse;
import com.example.rentalroom.contract.dto.CreateContractRequest;
import com.example.rentalroom.contract.dto.EndContractRequest;
import com.example.rentalroom.contract.dto.LivingTenantResponse;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/contracts")
public class ContractController {

    private final ContractService contractService;

    public ContractController(ContractService contractService) {
        this.contractService = contractService;
    }

    @GetMapping
    public List<ContractResponse> findAll(@RequestParam(required = false) ContractStatus status) {
        return contractService.findAll(status);
    }

    /** Everyone currently living under an ACTIVE contract, whatever the page filter shows. */
    @GetMapping("/living")
    public List<LivingTenantResponse> living() {
        return contractService.living();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ContractResponse create(@Valid @RequestBody CreateContractRequest request) {
        return contractService.create(request);
    }

    @PostMapping("/{id}/end")
    public ContractResponse end(@PathVariable Long id, @Valid @RequestBody EndContractRequest request) {
        return contractService.end(id, request);
    }
}
