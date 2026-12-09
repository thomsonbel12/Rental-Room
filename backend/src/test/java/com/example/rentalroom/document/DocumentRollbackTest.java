package com.example.rentalroom.document;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;

import com.example.rentalroom.tenant.Tenant;
import com.example.rentalroom.tenant.TenantRepository;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

/** If saving the row fails after the file was written, the rollback must remove the file again. */
@SpringBootTest
class DocumentRollbackTest {

    static final Path UPLOAD_DIR;

    static {
        try {
            UPLOAD_DIR = Files.createTempDirectory("rental-room-docs-rollback");
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    @DynamicPropertySource
    static void uploadDir(DynamicPropertyRegistry registry) {
        registry.add("app.documents.dir", UPLOAD_DIR::toString);
    }

    @MockitoSpyBean
    DocumentRepository documentRepository;

    @Autowired
    DocumentService documentService;

    @Autowired
    TenantRepository tenantRepository;

    @AfterEach
    void cleanUp() {
        tenantRepository.deleteAll();
    }

    @Test
    void failedSaveRemovesTheWrittenFile() throws IOException {
        Tenant tenant = tenantRepository.save(new Tenant("Nguyễn Văn A", "0901234567", null));
        doThrow(new IllegalStateException("db down")).when(documentRepository).save(any(Document.class));

        assertThatThrownBy(() -> documentService.upload(OwnerType.TENANT, tenant.getId(), DocumentKind.OTHER, "a.pdf",
                "application/pdf", "%PDF-1.4".getBytes()))
                .isInstanceOf(IllegalStateException.class);

        try (Stream<Path> files = Files.list(UPLOAD_DIR)) {
            assertThat(files.toList()).isEmpty();
        }
    }
}
