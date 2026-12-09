package com.example.rentalroom.document;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.rentalroom.contract.Contract;
import com.example.rentalroom.contract.ContractRepository;
import com.example.rentalroom.room.Room;
import com.example.rentalroom.room.RoomRepository;
import com.example.rentalroom.tenant.Tenant;
import com.example.rentalroom.tenant.TenantRepository;
import com.jayway.jsonpath.JsonPath;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.transaction.support.TransactionTemplate;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.time.LocalDateTime;
import java.util.UUID;
import java.util.concurrent.Callable;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Full flow against the real database and a temporary upload folder.
 * Deliberately NOT @Transactional: file clean-up runs after commit, so commits must really happen.
 */
@SpringBootTest
@AutoConfigureMockMvc
class DocumentApiTest {

    static final Path UPLOAD_DIR;

    static {
        try {
            UPLOAD_DIR = Files.createTempDirectory("rental-room-docs-test");
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    @DynamicPropertySource
    static void uploadDir(DynamicPropertyRegistry registry) {
        registry.add("app.documents.dir", UPLOAD_DIR::toString);
    }

    static final String APP_HEADER = "X-Requested-With";
    static final String APP = "rental-room";

    static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3};
    static final byte[] JPEG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 1, 2, 3};
    static final byte[] PDF = "%PDF-1.7\n%test".getBytes();
    static final byte[] EXE = {'M', 'Z', (byte) 0x90, 0, 3, 0, 0, 0};

    @Autowired
    MockMvc mockMvc;

    @Autowired
    DocumentRepository documentRepository;

    @Autowired
    ContractRepository contractRepository;

    @Autowired
    RoomRepository roomRepository;

    @Autowired
    TenantRepository tenantRepository;

    @Autowired
    TransactionTemplate transactionTemplate;

    @Autowired
    EntityManager entityManager;

    Tenant tenant;
    Contract contract;

    @BeforeEach
    void setUp() {
        tenant = tenantRepository.save(new Tenant("Nguyễn Văn A", "0901234567", null));
        Room room = roomRepository.save(new Room("D101", 2_500_000, null));
        contract = contractRepository.save(new Contract(room, tenant, LocalDate.of(2026, 12, 1), 2_500_000, 0, 0, 0, null));
    }

    @AfterEach
    void cleanUp() throws IOException {
        documentRepository.deleteAll();
        contractRepository.deleteAll();
        roomRepository.deleteAll();
        tenantRepository.deleteAll();
        try (Stream<Path> files = Files.list(UPLOAD_DIR)) {
            for (Path file : files.toList()) {
                Files.deleteIfExists(file);
            }
        }
    }

    private MvcResult upload(String owner, long ownerId, String kind, MockMultipartFile file) throws Exception {
        return mockMvc.perform(multipart("/api/" + owner + "/" + ownerId + "/documents").file(file).param("kind", kind).header(APP_HEADER, APP))
                .andReturn();
    }

    /** Tiny JSON reader over JsonPath, so the test does not depend on the Jackson version. */
    private static Json json(MvcResult result) throws Exception {
        return new Json(result.getResponse().getContentAsString());
    }

    record Json(String body) {
        Field get(String name) {
            return new Field(body, name);
        }

        boolean has(String name) {
            return body.contains("\"" + name + "\"");
        }
    }

    record Field(String body, String name) {
        String asString() {
            return String.valueOf((Object) JsonPath.read(body, "$." + name));
        }

        long asLong() {
            return Long.parseLong(asString());
        }
    }

    private static MockMultipartFile file(String name, String contentType, byte[] bytes) {
        return new MockMultipartFile("file", name, contentType, bytes);
    }

    private List<Path> filesOnDisk() throws IOException {
        try (Stream<Path> files = Files.list(UPLOAD_DIR)) {
            return files.toList();
        }
    }

    @Test
    void uploadListDownloadAndDeleteTenantDocument() throws Exception {
        MvcResult created = upload("tenants", tenant.getId(), "ID_FRONT", file("cccd truoc.png", "image/png", PNG));
        assertThat(created.getResponse().getStatus()).isEqualTo(201);
        Json body = json(created);
        long id = body.get("id").asLong();
        assertThat(body.get("kind").asString()).isEqualTo("ID_FRONT");
        assertThat(body.get("originalName").asString()).isEqualTo("cccd truoc.png");
        assertThat(body.get("contentType").asString()).isEqualTo("image/png");
        assertThat(body.get("sizeBytes").asLong()).isEqualTo(PNG.length);
        assertThat(body.has("uploadedAt")).isTrue();
        assertThat(body.has("storedName")).isFalse();

        List<Path> stored = filesOnDisk();
        assertThat(stored).hasSize(1);
        assertThat(stored.get(0).getFileName().toString()).matches("[0-9a-f-]{36}\\.png");

        mockMvc.perform(get("/api/tenants/" + tenant.getId() + "/documents"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(id));

        mockMvc.perform(get("/api/documents/" + id + "/content"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "image/png"))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("Cache-Control", "private, no-store"))
                .andExpect(header().string("Cross-Origin-Resource-Policy", "same-origin"))
                .andExpect(header().string("Content-Security-Policy",
                        "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'"))
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.startsWith("inline")))
                .andExpect(content().bytes(PNG));

        mockMvc.perform(delete("/api/documents/" + id).header(APP_HEADER, APP)).andExpect(status().isNoContent());
        assertThat(documentRepository.count()).isZero();
        assertThat(filesOnDisk()).isEmpty();
        mockMvc.perform(get("/api/documents/" + id + "/content")).andExpect(status().isNotFound());
    }

    @Test
    void uploadingIdFrontAgainReplacesThePreviousOne() throws Exception {
        long first = json(upload("tenants", tenant.getId(), "ID_FRONT", file("a.png", "image/png", PNG))).get("id").asLong();
        upload("tenants", tenant.getId(), "ID_BACK", file("b.png", "image/png", PNG));

        MvcResult second = upload("tenants", tenant.getId(), "ID_FRONT", file("c.jpg", "image/jpeg", JPEG));

        assertThat(second.getResponse().getStatus()).isEqualTo(201);
        assertThat(documentRepository.findById(first)).isEmpty();
        assertThat(documentRepository.count()).isEqualTo(2);
        assertThat(filesOnDisk()).hasSize(2);
    }

    @Test
    void contractAcceptsScanButNotIdCard() throws Exception {
        MvcResult scan = upload("contracts", contract.getId(), "CONTRACT_SCAN", file("hd.pdf", "application/pdf", PDF));
        assertThat(scan.getResponse().getStatus()).isEqualTo(201);

        MvcResult wrong = upload("contracts", contract.getId(), "ID_FRONT", file("a.png", "image/png", PNG));
        assertThat(wrong.getResponse().getStatus()).isEqualTo(400);
        assertThat(json(wrong).get("message").asString()).isEqualTo("Loại giấy tờ không hợp với hợp đồng");

        MvcResult wrongTenant = upload("tenants", tenant.getId(), "CONTRACT_SCAN", file("hd.pdf", "application/pdf", PDF));
        assertThat(wrongTenant.getResponse().getStatus()).isEqualTo(400);
        assertThat(json(wrongTenant).get("message").asString()).isEqualTo("Loại giấy tờ không hợp với người thuê");

        mockMvc.perform(get("/api/contracts/" + contract.getId() + "/documents"))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].contentType").value("application/pdf"));
    }

    @Test
    void rejectsPngDeclaredAsPdf() throws Exception {
        MvcResult result = upload("tenants", tenant.getId(), "OTHER", file("x.pdf", "application/pdf", PNG));

        assertThat(result.getResponse().getStatus()).isEqualTo(400);
        assertThat(json(result).get("message").asString()).isEqualTo("Chỉ nhận ảnh JPG, PNG, WebP hoặc PDF");
        assertThat(filesOnDisk()).isEmpty();
    }

    @Test
    void rejectsExecutableRenamedToJpg() throws Exception {
        MvcResult result = upload("tenants", tenant.getId(), "OTHER", file("anh.jpg", "image/jpeg", EXE));

        assertThat(result.getResponse().getStatus()).isEqualTo(400);
        assertThat(json(result).get("message").asString()).isEqualTo("Chỉ nhận ảnh JPG, PNG, WebP hoặc PDF");
        assertThat(documentRepository.count()).isZero();
    }

    @Test
    void rejectsFileOverFiveMegabytes() throws Exception {
        byte[] big = new byte[5 * 1024 * 1024 + 1];
        System.arraycopy(PNG, 0, big, 0, PNG.length);

        MvcResult result = upload("tenants", tenant.getId(), "OTHER", file("big.png", "image/png", big));

        assertThat(result.getResponse().getStatus()).isEqualTo(413);
        assertThat(json(result).get("message").asString()).isEqualTo("Tệp quá lớn (tối đa 5 MB)");
        assertThat(filesOnDisk()).isEmpty();
    }

    @Test
    void rejectsEleventhDocument() throws Exception {
        for (int i = 0; i < 10; i++) {
            assertThat(upload("tenants", tenant.getId(), "OTHER", file("f" + i + ".pdf", "application/pdf", PDF))
                    .getResponse().getStatus()).isEqualTo(201);
        }

        MvcResult result = upload("tenants", tenant.getId(), "OTHER", file("f10.pdf", "application/pdf", PDF));

        assertThat(result.getResponse().getStatus()).isEqualTo(400);
        assertThat(json(result).get("message").asString()).isEqualTo("Mỗi hồ sơ lưu tối đa 10 giấy tờ");
        assertThat(filesOnDisk()).hasSize(10);
    }

    @Test
    void missingOwnerReturns404() throws Exception {
        MvcResult tenantMissing = upload("tenants", 999_999, "OTHER", file("a.png", "image/png", PNG));
        assertThat(tenantMissing.getResponse().getStatus()).isEqualTo(404);
        assertThat(json(tenantMissing).get("message").asString()).isEqualTo("Không tìm thấy người thuê");

        mockMvc.perform(get("/api/contracts/999999/documents"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Không tìm thấy hợp đồng"));
        assertThat(filesOnDisk()).isEmpty();
    }

    @Test
    void deletingDocumentWhoseFileIsMissingStillSucceeds() throws Exception {
        long id = json(upload("tenants", tenant.getId(), "OTHER", file("a.png", "image/png", PNG))).get("id").asLong();
        for (Path path : filesOnDisk()) {
            Files.delete(path);
        }

        mockMvc.perform(get("/api/documents/" + id + "/content")).andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/documents/" + id).header(APP_HEADER, APP)).andExpect(status().isNoContent());
        assertThat(documentRepository.count()).isZero();
    }

    @Test
    void deletingMissingDocumentReturns404() throws Exception {
        mockMvc.perform(delete("/api/documents/999999").header(APP_HEADER, APP))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Không tìm thấy giấy tờ"));
    }

    @Test
    void originalNameIsStrippedOfPathsAndControlCharacters() throws Exception {
        MvcResult created = upload("tenants", tenant.getId(), "OTHER",
                file("..\\..\\windows/evil\"na\u0007me.png", "image/png", PNG));

        assertThat(json(created).get("originalName").asString()).isEqualTo("evilname.png");
        assertThat(filesOnDisk()).hasSize(1);
        assertThat(filesOnDisk().get(0).getParent()).isEqualTo(UPLOAD_DIR);
    }

    @Test
    void deletingTenantDeletesTheirDocumentsAndFiles() throws Exception {
        Tenant other = tenantRepository.save(new Tenant("Lê Thị B", "0912345678", null));
        upload("tenants", other.getId(), "ID_FRONT", file("a.png", "image/png", PNG));
        upload("tenants", other.getId(), "OTHER", file("b.pdf", "application/pdf", PDF));

        mockMvc.perform(delete("/api/tenants/" + other.getId())).andExpect(status().isNoContent());

        assertThat(documentRepository.count()).isZero();
        assertThat(filesOnDisk()).isEmpty();
    }

    @Test
    void refusedTenantDeletionKeepsDocumentsAndFiles() throws Exception {
        upload("tenants", tenant.getId(), "ID_FRONT", file("a.png", "image/png", PNG));

        // tenant holds a contract: the foreign key refuses the delete (409) and nothing is lost
        mockMvc.perform(delete("/api/tenants/" + tenant.getId())).andExpect(status().isConflict());

        assertThat(documentRepository.count()).isEqualTo(1);
        assertThat(filesOnDisk()).hasSize(1);
    }

    @Test
    void writesWithoutTheAppHeaderAreRefused() throws Exception {
        mockMvc.perform(multipart("/api/tenants/" + tenant.getId() + "/documents")
                        .file(file("a.png", "image/png", PNG)).param("kind", "OTHER"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value("Yêu cầu bị từ chối: chỉ gửi được từ ứng dụng"));
        assertThat(filesOnDisk()).isEmpty();

        long id = json(upload("tenants", tenant.getId(), "OTHER", file("a.png", "image/png", PNG))).get("id").asLong();
        mockMvc.perform(delete("/api/documents/" + id)).andExpect(status().isForbidden());
        // a cross-site page cannot fake Sec-Fetch-Site, so it is refused even with the header
        mockMvc.perform(delete("/api/documents/" + id).header(APP_HEADER, APP).header("Sec-Fetch-Site", "cross-site"))
                .andExpect(status().isForbidden());
        assertThat(documentRepository.count()).isEqualTo(1);

        mockMvc.perform(delete("/api/documents/" + id).header(APP_HEADER, APP).header("Sec-Fetch-Site", "same-origin"))
                .andExpect(status().isNoContent());
    }

    @Test
    void downloadNameAlwaysEndsWithTheDetectedExtension() throws Exception {
        long id = json(upload("contracts", contract.getId(), "CONTRACT_SCAN",
                file("Hợp đồng P101.html.bat", "application/pdf", PDF))).get("id").asLong();

        // metadata keeps the (sanitised) original name; the download name gets exactly one, safe extension
        mockMvc.perform(get("/api/contracts/" + contract.getId() + "/documents"))
                .andExpect(jsonPath("$[0].originalName").value("Hợp đồng P101.html.bat"));
        mockMvc.perform(get("/api/documents/" + id + "/content"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "application/pdf"))
                .andExpect(header().string("Content-Security-Policy", "sandbox"))
                .andExpect(header().string("Cross-Origin-Resource-Policy", "same-origin"))
                .andExpect(header().string("Content-Disposition",
                        org.hamcrest.Matchers.containsString("filename*=UTF-8''H%E1%BB%A3p%20%C4%91%E1%BB%93ng%20P101_html.pdf")));
    }

    @Test
    void concurrentIdFrontUploadsKeepOnlyOne() throws Exception {
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(4);
        try {
            List<Future<Integer>> results = new java.util.ArrayList<>();
            for (int i = 0; i < 4; i++) {
                String name = "front" + i + ".png";
                results.add(pool.submit(() -> {
                    start.await();
                    return upload("tenants", tenant.getId(), "ID_FRONT", file(name, "image/png", PNG)).getResponse().getStatus();
                }));
            }
            start.countDown();
            for (Future<Integer> result : results) {
                assertThat(result.get(30, TimeUnit.SECONDS)).isEqualTo(201);
            }
        } finally {
            pool.shutdown();
        }

        assertThat(documentRepository.count()).isEqualTo(1);
        assertThat(filesOnDisk()).hasSize(1);
    }

    @Test
    void concurrentUploadsNeverPassTheCap() throws Exception {
        for (int i = 0; i < 9; i++) {
            upload("tenants", tenant.getId(), "OTHER", file("f" + i + ".pdf", "application/pdf", PDF));
        }
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(3);
        try {
            List<Future<Integer>> results = new java.util.ArrayList<>();
            for (int i = 0; i < 3; i++) {
                results.add(pool.submit(() -> {
                    start.await();
                    return upload("tenants", tenant.getId(), "OTHER", file("x.pdf", "application/pdf", PDF)).getResponse().getStatus();
                }));
            }
            start.countDown();
            List<Integer> statuses = new java.util.ArrayList<>();
            for (Future<Integer> result : results) {
                statuses.add(result.get(30, TimeUnit.SECONDS));
            }
            assertThat(statuses).containsExactlyInAnyOrder(201, 400, 400);
        } finally {
            pool.shutdown();
        }

        assertThat(documentRepository.count()).isEqualTo(10);
        assertThat(filesOnDisk()).hasSize(10);
    }

    /**
     * Runs {@code inside} in a transaction that holds the owner's row lock (like an upload in progress), starts
     * {@code request} on another thread while the lock is held, then commits and returns the request's status.
     * The request should wait for the lock; if it is slower than the pause it simply starts after the commit.
     */
    private int whileOwnerLocked(Class<?> ownerClass, Long ownerId, Runnable inside, Callable<Integer> request)
            throws Exception {
        ExecutorService pool = Executors.newSingleThreadExecutor();
        try {
            Future<Integer> result = transactionTemplate.execute(status -> {
                entityManager.find(ownerClass, ownerId, LockModeType.PESSIMISTIC_WRITE);
                inside.run();
                entityManager.flush();
                Future<Integer> started = pool.submit(request);
                try {
                    Thread.sleep(500);
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                }
                return started;
            });
            return result.get(30, TimeUnit.SECONDS);
        } finally {
            pool.shutdown();
        }
    }

    private static Document documentRow(Long ownerId, DocumentKind kind) {
        return new Document(OwnerType.TENANT, ownerId, kind, "a.png", UUID.randomUUID() + ".png", "image/png", PNG.length,
                LocalDateTime.of(2026, 12, 1, 8, 0));
    }

    @Test
    void deletingTenantWaitsForAnUploadInProgressAndLeavesNoOrphanDocument() throws Exception {
        Tenant other = tenantRepository.save(new Tenant("Lê Thị B", "0912345678", null));

        int status = whileOwnerLocked(Tenant.class, other.getId(),
                () -> entityManager.persist(documentRow(other.getId(), DocumentKind.OTHER)),
                () -> mockMvc.perform(delete("/api/tenants/" + other.getId())).andReturn().getResponse().getStatus());

        assertThat(status).isEqualTo(204);
        assertThat(tenantRepository.existsById(other.getId())).isFalse();
        assertThat(documentRepository.count()).isZero();
    }

    @Test
    void deletingDocumentReplacedMeanwhileReturns404() throws Exception {
        long id = json(upload("tenants", tenant.getId(), "ID_FRONT", file("a.png", "image/png", PNG))).get("id").asLong();

        // a replacing upload holds the tenant lock and has already removed the old row
        int status = whileOwnerLocked(Tenant.class, tenant.getId(),
                () -> {
                    entityManager.remove(entityManager.find(Document.class, id));
                    entityManager.persist(documentRow(tenant.getId(), DocumentKind.ID_FRONT));
                },
                () -> mockMvc.perform(delete("/api/documents/" + id).header(APP_HEADER, APP))
                        .andReturn().getResponse().getStatus());

        assertThat(status).isEqualTo(404);
        assertThat(documentRepository.count()).isEqualTo(1);
    }
}
