package com.example.rentalroom.document;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.document.DocumentService.DocumentContent;
import com.example.rentalroom.document.dto.DocumentResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api")
public class DocumentController {

    private final DocumentService documentService;

    public DocumentController(DocumentService documentService) {
        this.documentService = documentService;
    }

    @GetMapping("/tenants/{id}/documents")
    public List<DocumentResponse> tenantDocuments(@PathVariable Long id) {
        return documentService.list(OwnerType.TENANT, id);
    }

    @GetMapping("/contracts/{id}/documents")
    public List<DocumentResponse> contractDocuments(@PathVariable Long id) {
        return documentService.list(OwnerType.CONTRACT, id);
    }

    @PostMapping(path = "/tenants/{id}/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public DocumentResponse uploadTenantDocument(@PathVariable Long id, @RequestParam("kind") DocumentKind kind,
            @RequestParam("file") MultipartFile file) {
        return upload(OwnerType.TENANT, id, kind, file);
    }

    @PostMapping(path = "/contracts/{id}/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public DocumentResponse uploadContractDocument(@PathVariable Long id, @RequestParam("kind") DocumentKind kind,
            @RequestParam("file") MultipartFile file) {
        return upload(OwnerType.CONTRACT, id, kind, file);
    }

    /**
     * Sends the file with the type we validated on upload. nosniff stops the browser from guessing another
     * type; inline + a cleaned filename lets images / PDF open in a tab; no-store keeps ID photos out of caches.
     */
    @GetMapping("/documents/{id}/content")
    public ResponseEntity<Resource> content(@PathVariable Long id) {
        DocumentContent content = documentService.content(id);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(content.contentType()))
                .header("X-Content-Type-Options", "nosniff")
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.inline().filename(content.fileName(), StandardCharsets.UTF_8).build().toString())
                .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
                .body(new FileSystemResource(content.path()));
    }

    @DeleteMapping("/documents/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        documentService.delete(id);
    }

    private DocumentResponse upload(OwnerType ownerType, Long id, DocumentKind kind, MultipartFile file) {
        // Checked before reading, so an oversize file is never loaded into memory.
        if (file.getSize() > DocumentService.MAX_SIZE_BYTES) {
            throw DocumentService.tooLarge();
        }
        try {
            return documentService.upload(ownerType, id, kind, file.getOriginalFilename(), file.getContentType(),
                    file.getBytes());
        } catch (IOException e) {
            throw BusinessException.badRequest("Không đọc được tệp tải lên");
        }
    }
}
