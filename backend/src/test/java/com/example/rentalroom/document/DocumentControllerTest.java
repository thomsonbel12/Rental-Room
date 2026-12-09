package com.example.rentalroom.document;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.common.GlobalExceptionHandler;
import com.example.rentalroom.document.DocumentService.DocumentContent;
import com.example.rentalroom.document.dto.DocumentResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(DocumentController.class)
@Import(GlobalExceptionHandler.class)
class DocumentControllerTest {

    static final byte[] PDF = "%PDF-1.7".getBytes();

    @Autowired
    MockMvc mockMvc;

    @MockitoBean
    DocumentService documentService;

    @Test
    void uploadPassesNameTypeAndBytesToService() throws Exception {
        when(documentService.upload(eq(OwnerType.CONTRACT), eq(7L), eq(DocumentKind.CONTRACT_SCAN), eq("hd.pdf"),
                eq("application/pdf"), any()))
                .thenReturn(new DocumentResponse(1L, DocumentKind.CONTRACT_SCAN, "hd.pdf", "application/pdf", 8,
                        LocalDateTime.of(2026, 12, 9, 10, 0)));

        mockMvc.perform(multipart("/api/contracts/7/documents")
                        .file(new MockMultipartFile("file", "hd.pdf", "application/pdf", PDF))
                        .param("kind", "CONTRACT_SCAN"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.uploadedAt").value("2026-12-09T10:00:00"));
    }

    @Test
    void rejectsUnknownKind() throws Exception {
        mockMvc.perform(multipart("/api/tenants/1/documents")
                        .file(new MockMultipartFile("file", "a.pdf", "application/pdf", PDF))
                        .param("kind", "PASSPORT"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Dữ liệu gửi lên không hợp lệ"));
    }

    @Test
    void rejectsMissingFile() throws Exception {
        mockMvc.perform(multipart("/api/tenants/1/documents").param("kind", "OTHER"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").exists());
    }

    @Test
    void rejectsOversizeFileBeforeCallingService() throws Exception {
        byte[] big = new byte[(int) DocumentService.MAX_SIZE_BYTES + 1];

        mockMvc.perform(multipart("/api/tenants/1/documents")
                        .file(new MockMultipartFile("file", "big.pdf", "application/pdf", big))
                        .param("kind", "OTHER"))
                .andExpect(status().isContentTooLarge())
                .andExpect(jsonPath("$.message").value("Tệp quá lớn (tối đa 5 MB)"));
        verify(documentService, never()).upload(any(), anyLong(), any(), any(), any(), any());
    }

    @Test
    void contentIsServedWithSafeHeaders(@TempDir Path dir) throws Exception {
        Path file = Files.write(dir.resolve("x.pdf"), PDF);
        when(documentService.content(5L)).thenReturn(new DocumentContent(file, "application/pdf", "Hợp đồng P101.pdf"));

        mockMvc.perform(get("/api/documents/5/content"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "application/pdf"))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("Cache-Control", "private, no-store"))
                .andExpect(header().string("Content-Disposition",
                        org.hamcrest.Matchers.allOf(
                                org.hamcrest.Matchers.startsWith("inline;"),
                                org.hamcrest.Matchers.containsString("filename*=UTF-8''H%E1%BB%A3p%20%C4%91%E1%BB%93ng%20P101.pdf"))))
                .andExpect(content().bytes(PDF));
    }

    @Test
    void missingDocumentReturns404() throws Exception {
        when(documentService.content(9L)).thenThrow(BusinessException.notFound("Không tìm thấy giấy tờ"));

        mockMvc.perform(get("/api/documents/9/content"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Không tìm thấy giấy tờ"));
    }
}
