package com.example.rentalroom.document;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.document.DocumentService.DocumentContent;
import com.example.rentalroom.document.dto.DocumentResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Set;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api")
public class DocumentController {

    /** Header the frontend's apiFetch sends on every write; a plain HTML form on another site cannot add it. */
    static final String APP_HEADER = "X-Requested-With";
    static final String APP_HEADER_VALUE = "rental-room";
    private static final Set<String> ALLOWED_FETCH_SITES = Set.of("same-origin", "none");

    static final String IMAGE_CSP = "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'";
    /** PDFs open in the browser's viewer; sandbox stops scripts / forms inside the PDF page (the viewer itself may ignore it). */
    static final String PDF_CSP = "sandbox";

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
            @RequestParam("file") MultipartFile file,
            @RequestHeader(value = APP_HEADER, required = false) String appHeader,
            @RequestHeader(value = "Sec-Fetch-Site", required = false) String fetchSite) {
        requireAppRequest(appHeader, fetchSite);
        return upload(OwnerType.TENANT, id, kind, file);
    }

    @PostMapping(path = "/contracts/{id}/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public DocumentResponse uploadContractDocument(@PathVariable Long id, @RequestParam("kind") DocumentKind kind,
            @RequestParam("file") MultipartFile file,
            @RequestHeader(value = APP_HEADER, required = false) String appHeader,
            @RequestHeader(value = "Sec-Fetch-Site", required = false) String fetchSite) {
        requireAppRequest(appHeader, fetchSite);
        return upload(OwnerType.CONTRACT, id, kind, file);
    }

    /** Meter photos of a saved reading row. {id} is the meter_reading id, not the room id of PUT /api/readings/{roomId}/{period}. */
    @GetMapping("/readings/{id}/documents")
    public List<DocumentResponse> readingDocuments(@PathVariable Long id) {
        return documentService.list(OwnerType.READING, id);
    }

    @PostMapping(path = "/readings/{id}/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public DocumentResponse uploadReadingDocument(@PathVariable Long id, @RequestParam("kind") DocumentKind kind,
            @RequestParam("file") MultipartFile file,
            @RequestHeader(value = APP_HEADER, required = false) String appHeader,
            @RequestHeader(value = "Sec-Fetch-Site", required = false) String fetchSite) {
        requireAppRequest(appHeader, fetchSite);
        return upload(OwnerType.READING, id, kind, file);
    }

    /**
     * Sends the file with the type we validated on upload. nosniff stops the browser from guessing another
     * type; inline + a cleaned filename with the real extension lets images / PDF open in a tab; no-store keeps
     * ID photos out of caches; CORP stops other sites embedding them; CSP locks down the opened page.
     */
    @GetMapping("/documents/{id}/content")
    public ResponseEntity<byte[]> content(@PathVariable Long id) {
        DocumentContent content = documentService.content(id);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(content.type().contentType()))
                .header("X-Content-Type-Options", "nosniff")
                .header("Cross-Origin-Resource-Policy", "same-origin")
                .header("Content-Security-Policy", content.type() == FileType.PDF ? PDF_CSP : IMAGE_CSP)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.inline().filename(content.fileName(), StandardCharsets.UTF_8).build().toString())
                .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
                .body(content.bytes());
    }

    @DeleteMapping("/documents/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id,
            @RequestHeader(value = APP_HEADER, required = false) String appHeader,
            @RequestHeader(value = "Sec-Fetch-Site", required = false) String fetchSite) {
        requireAppRequest(appHeader, fetchSite);
        documentService.delete(id);
    }

    /**
     * CSRF guard for the document writes (the app has no login, so no session token to check): the request must
     * carry our custom header — a cross-site form / image cannot set it, and a cross-site fetch with it needs a
     * CORS preflight we never allow — and, when the browser says where it came from, come from this same site.
     */
    static void requireAppRequest(String appHeader, String fetchSite) {
        boolean fromApp = APP_HEADER_VALUE.equals(appHeader);
        boolean sameSite = fetchSite == null || ALLOWED_FETCH_SITES.contains(fetchSite);
        if (!fromApp || !sameSite) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "Yêu cầu bị từ chối: chỉ gửi được từ ứng dụng");
        }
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
