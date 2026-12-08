package com.example.rentalroom.invoice;

import com.example.rentalroom.invoice.dto.GenerateInvoicesRequest;
import com.example.rentalroom.invoice.dto.GenerateInvoicesResponse;
import com.example.rentalroom.invoice.dto.InvoiceDetail;
import com.example.rentalroom.invoice.dto.InvoiceSummary;
import jakarta.validation.Valid;
import java.time.YearMonth;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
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
@RequestMapping("/api/invoices")
public class InvoiceController {

    private final InvoiceService invoiceService;

    public InvoiceController(InvoiceService invoiceService) {
        this.invoiceService = invoiceService;
    }

    /** Returns 200 (not 201): a run may create nothing and only list skipped rooms. */
    @PostMapping("/generate")
    public GenerateInvoicesResponse generate(@Valid @RequestBody GenerateInvoicesRequest request) {
        return invoiceService.generate(request.period(), request.roomId());
    }

    @GetMapping
    public List<InvoiceSummary> list(@RequestParam @DateTimeFormat(pattern = "yyyy-MM") YearMonth period) {
        return invoiceService.list(period);
    }

    /** Invoice history of one room, newest month first. */
    @GetMapping("/room/{roomId}")
    public List<InvoiceSummary> listByRoom(@PathVariable Long roomId) {
        return invoiceService.listByRoom(roomId);
    }

    @GetMapping("/{id}")
    public InvoiceDetail get(@PathVariable Long id) {
        return invoiceService.get(id);
    }

    @PostMapping("/{id}/pay")
    public InvoiceDetail pay(@PathVariable Long id) {
        return invoiceService.markPaid(id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        invoiceService.delete(id);
    }
}
