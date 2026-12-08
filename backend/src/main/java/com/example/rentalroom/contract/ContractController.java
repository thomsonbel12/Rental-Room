package com.example.rentalroom.contract;

import com.example.rentalroom.contract.dto.AddMemberRequest;
import com.example.rentalroom.contract.dto.ContractResponse;
import com.example.rentalroom.contract.dto.CreateContractRequest;
import com.example.rentalroom.contract.dto.DepositRefundRequest;
import com.example.rentalroom.contract.dto.EndContractRequest;
import com.example.rentalroom.contract.dto.LivingTenantResponse;
import com.example.rentalroom.contract.dto.MoveOutRequest;
import com.example.rentalroom.contract.dto.TransferRequest;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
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

    @PostMapping("/{id}/members")
    public ContractResponse addMember(@PathVariable Long id, @Valid @RequestBody AddMemberRequest request) {
        return contractService.addMember(id, request);
    }

    @PostMapping("/{id}/members/{memberId}/move-out")
    public ContractResponse moveOut(@PathVariable Long id, @PathVariable Long memberId,
            @Valid @RequestBody MoveOutRequest request) {
        return contractService.moveOut(id, memberId, request);
    }

    @PostMapping("/{id}/transfer")
    public ContractResponse transfer(@PathVariable Long id, @Valid @RequestBody TransferRequest request) {
        return contractService.transfer(id, request);
    }

    /** Undoes the latest member change (add / move out / transfer) of an ACTIVE contract. */
    @PostMapping("/{id}/undo")
    public ContractResponse undo(@PathVariable Long id) {
        return contractService.undo(id);
    }

    /** Marks an ENDED contract's deposit as refunded; marking again overwrites. */
    @PostMapping("/{id}/deposit-refund")
    public ContractResponse markDepositRefunded(@PathVariable Long id,
            @Valid @RequestBody DepositRefundRequest request) {
        return contractService.markDepositRefunded(id, request);
    }

    @DeleteMapping("/{id}/deposit-refund")
    public ContractResponse clearDepositRefund(@PathVariable Long id) {
        return contractService.clearDepositRefund(id);
    }
}
