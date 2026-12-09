package com.example.rentalroom.document;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.rentalroom.contract.Contract;
import com.example.rentalroom.contract.ContractRepository;
import com.example.rentalroom.invoice.Invoice;
import com.example.rentalroom.invoice.InvoiceRepository;
import com.example.rentalroom.reading.MeterReading;
import com.example.rentalroom.reading.MeterReadingRepository;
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
import java.time.YearMonth;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Meter photos (Đợt 16): documents owned by a meter reading row. Real commits (file clean-up runs after commit),
 * so NOT @Transactional — every row is removed in @AfterEach.
 */
@SpringBootTest
@AutoConfigureMockMvc
class MeterPhotoApiTest {

    static final Path UPLOAD_DIR;

    static {
        try {
            UPLOAD_DIR = Files.createTempDirectory("rental-room-meter-test");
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
    static final YearMonth NOV = YearMonth.of(2026, 11);

    static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3};
    static final byte[] JPEG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 1, 2, 3};
    static final byte[] PDF = "%PDF-1.7\n%test".getBytes();

    @Autowired
    MockMvc mockMvc;

    @Autowired
    DocumentRepository documentRepository;

    @Autowired
    InvoiceRepository invoiceRepository;

    @Autowired
    MeterReadingRepository meterReadingRepository;

    @Autowired
    ContractRepository contractRepository;

    @Autowired
    RoomRepository roomRepository;

    @Autowired
    TenantRepository tenantRepository;

    Room room;
    Contract contract;
    MeterReading reading;

    @BeforeEach
    void setUp() {
        Tenant tenant = tenantRepository.save(new Tenant("Trần Văn C", "0901112223", null));
        room = roomRepository.save(new Room("M601", 2_500_000, null));
        contract = contractRepository.save(new Contract(room, tenant, LocalDate.of(2026, 10, 1), 2_500_000, 0, 100, 10, null));
        reading = meterReadingRepository.save(new MeterReading(room, NOV, 150, 14));
    }

    @AfterEach
    void cleanUp() throws IOException {
        documentRepository.deleteAll();
        invoiceRepository.deleteAll();
        meterReadingRepository.deleteAll();
        contractRepository.deleteAll();
        roomRepository.deleteAll();
        tenantRepository.deleteAll();
        try (Stream<Path> files = Files.list(UPLOAD_DIR)) {
            for (Path file : files.toList()) {
                Files.deleteIfExists(file);
            }
        }
    }

    private MvcResult upload(long readingId, String kind, MockMultipartFile file) throws Exception {
        return mockMvc.perform(multipart("/api/readings/" + readingId + "/documents").file(file).param("kind", kind)
                .header(APP_HEADER, APP)).andReturn();
    }

    private static MockMultipartFile file(String name, String contentType, byte[] bytes) {
        return new MockMultipartFile("file", name, contentType, bytes);
    }

    private static String message(MvcResult result) throws Exception {
        return JsonPath.read(result.getResponse().getContentAsString(), "$.message");
    }

    private static long id(MvcResult result) throws Exception {
        return ((Number) JsonPath.read(result.getResponse().getContentAsString(), "$.id")).longValue();
    }

    private List<Path> filesOnDisk() throws IOException {
        try (Stream<Path> files = Files.list(UPLOAD_DIR)) {
            return files.toList();
        }
    }

    private void lockByInvoice(YearMonth period) {
        invoiceRepository.save(new Invoice(room, contract, period, "Trần Văn C", 100, 150, 10, 14, List.of(), 0));
    }

    @Test
    void uploadAndListBothMeterPhotos() throws Exception {
        MvcResult electricity = upload(reading.getId(), "METER_ELECTRICITY", file("dien.jpg", "image/jpeg", JPEG));
        MvcResult water = upload(reading.getId(), "METER_WATER", file("nuoc.png", "image/png", PNG));

        assertThat(electricity.getResponse().getStatus()).isEqualTo(201);
        assertThat(water.getResponse().getStatus()).isEqualTo(201);
        mockMvc.perform(get("/api/readings/" + reading.getId() + "/documents"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));
        mockMvc.perform(get("/api/documents/" + id(water) + "/content")).andExpect(status().isOk());
        assertThat(filesOnDisk()).hasSize(2);
    }

    @Test
    void uploadingTheSameMeterAgainReplacesTheOldPhoto() throws Exception {
        long first = id(upload(reading.getId(), "METER_ELECTRICITY", file("a.png", "image/png", PNG)));

        MvcResult second = upload(reading.getId(), "METER_ELECTRICITY", file("b.jpg", "image/jpeg", JPEG));

        assertThat(second.getResponse().getStatus()).isEqualTo(201);
        assertThat(documentRepository.findById(first)).isEmpty();
        assertThat(documentRepository.count()).isEqualTo(1);
        assertThat(filesOnDisk()).hasSize(1);
    }

    @Test
    void readingAcceptsOnlyMeterKinds() throws Exception {
        MvcResult result = upload(reading.getId(), "OTHER", file("a.png", "image/png", PNG));

        assertThat(result.getResponse().getStatus()).isEqualTo(400);
        assertThat(message(result)).isEqualTo("Loại giấy tờ không hợp với chỉ số điện nước");

        MvcResult meterOnTenant = mockMvc.perform(multipart("/api/contracts/" + contract.getId() + "/documents")
                .file(file("a.png", "image/png", PNG)).param("kind", "METER_WATER").header(APP_HEADER, APP)).andReturn();
        assertThat(meterOnTenant.getResponse().getStatus()).isEqualTo(400);
        assertThat(filesOnDisk()).isEmpty();
    }

    @Test
    void meterPhotoRejectsPdf() throws Exception {
        MvcResult result = upload(reading.getId(), "METER_WATER", file("nuoc.pdf", "application/pdf", PDF));

        assertThat(result.getResponse().getStatus()).isEqualTo(400);
        assertThat(message(result)).isEqualTo("Ảnh đồng hồ chỉ nhận JPG, PNG hoặc WebP");
        assertThat(documentRepository.count()).isZero();
        assertThat(filesOnDisk()).isEmpty();
    }

    @Test
    void missingReadingReturns404() throws Exception {
        MvcResult result = upload(999_999, "METER_WATER", file("a.png", "image/png", PNG));
        assertThat(result.getResponse().getStatus()).isEqualTo(404);
        assertThat(message(result)).isEqualTo("Không tìm thấy chỉ số điện nước");

        mockMvc.perform(get("/api/readings/999999/documents"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Không tìm thấy chỉ số điện nước"));
        assertThat(filesOnDisk()).isEmpty();
    }

    @Test
    void lockedReadingRefusesUploadAndDeleteButStillShowsPhotos() throws Exception {
        long photo = id(upload(reading.getId(), "METER_ELECTRICITY", file("a.png", "image/png", PNG)));
        // an invoice for a LATER month also locks this reading (it is that invoice's "old" value)
        lockByInvoice(NOV.plusMonths(1));

        MvcResult refused = upload(reading.getId(), "METER_WATER", file("b.png", "image/png", PNG));
        assertThat(refused.getResponse().getStatus()).isEqualTo(409);
        assertThat(message(refused)).isEqualTo(
                "Đã lập hoá đơn tháng 12/2026 cho phòng M601. Xoá hoá đơn trước khi sửa ảnh đồng hồ.");

        mockMvc.perform(delete("/api/documents/" + photo).header(APP_HEADER, APP))
                .andExpect(status().isConflict());

        mockMvc.perform(get("/api/readings/" + reading.getId() + "/documents"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
        mockMvc.perform(get("/api/documents/" + photo + "/content")).andExpect(status().isOk());
        assertThat(documentRepository.count()).isEqualTo(1);
        assertThat(filesOnDisk()).hasSize(1);
    }

    @Test
    void unlockedPhotoCanBeDeleted() throws Exception {
        long photo = id(upload(reading.getId(), "METER_WATER", file("a.png", "image/png", PNG)));
        // an invoice of an EARLIER month does not lock this reading
        lockByInvoice(NOV.minusMonths(1));

        mockMvc.perform(delete("/api/documents/" + photo).header(APP_HEADER, APP)).andExpect(status().isNoContent());

        assertThat(documentRepository.count()).isZero();
        assertThat(filesOnDisk()).isEmpty();
    }

    @Test
    void readingRowCarriesItsIdAndPhotoCount() throws Exception {
        upload(reading.getId(), "METER_ELECTRICITY", file("a.png", "image/png", PNG));
        upload(reading.getId(), "METER_WATER", file("b.png", "image/png", PNG));

        mockMvc.perform(get("/api/readings").param("period", "2026-11"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.roomCode == 'M601')].readingId").value(reading.getId().intValue()))
                .andExpect(jsonPath("$[?(@.roomCode == 'M601')].photoCount").value(2));
        // month without a saved reading: no id, no photos
        mockMvc.perform(get("/api/readings").param("period", "2026-12"))
                .andExpect(jsonPath("$[?(@.roomCode == 'M601')].readingId").value(org.hamcrest.Matchers.contains((Object) null)))
                .andExpect(jsonPath("$[?(@.roomCode == 'M601')].photoCount").value(0));
    }

    @Test
    void savingTheReadingAgainKeepsItsPhotos() throws Exception {
        upload(reading.getId(), "METER_WATER", file("a.png", "image/png", PNG));

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .put("/api/readings/" + room.getId() + "/2026-11")
                        .contentType("application/json").content("{\"electricity\":160,\"water\":15}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.row.readingId").value(reading.getId().intValue()))
                .andExpect(jsonPath("$.row.photoCount").value(1));
        assertThat(documentRepository.count()).isEqualTo(1);
    }

    @Test
    void roomWithReadingPhotosCannotBeDeletedAndPhotosStay() throws Exception {
        upload(reading.getId(), "METER_ELECTRICITY", file("a.png", "image/png", PNG));

        // readings are never deleted on their own; deleting the room is refused by the foreign keys
        mockMvc.perform(delete("/api/rooms/" + room.getId())).andExpect(status().isConflict());

        assertThat(meterReadingRepository.findById(reading.getId())).isPresent();
        assertThat(documentRepository.count()).isEqualTo(1);
        assertThat(filesOnDisk()).hasSize(1);
    }

    @Test
    void writesWithoutTheAppHeaderAreRefused() throws Exception {
        mockMvc.perform(multipart("/api/readings/" + reading.getId() + "/documents")
                        .file(file("a.png", "image/png", PNG)).param("kind", "METER_WATER"))
                .andExpect(status().isForbidden());
        assertThat(filesOnDisk()).isEmpty();
    }
}
