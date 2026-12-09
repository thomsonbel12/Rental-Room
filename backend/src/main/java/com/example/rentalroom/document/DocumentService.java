package com.example.rentalroom.document;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.contract.Contract;
import com.example.rentalroom.contract.ContractRepository;
import com.example.rentalroom.document.dto.DocumentResponse;
import com.example.rentalroom.invoice.InvoiceRepository;
import com.example.rentalroom.reading.MeterReading;
import com.example.rentalroom.reading.MeterReadingRepository;
import com.example.rentalroom.tenant.Tenant;
import com.example.rentalroom.tenant.TenantRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.persistence.PersistenceContext;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.NoSuchFileException;
import java.nio.file.Files;
import java.time.Clock;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Limit;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * ID card photos and contract scans. Files are only touched in an order that never leaves an orphan:
 * a new file is written first and removed again if the transaction rolls back; old files are removed
 * only after the transaction has committed.
 */
@Service
public class DocumentService {

    public static final long MAX_SIZE_BYTES = 5L * 1024 * 1024;
    public static final int MAX_PER_OWNER = 10;
    static final String METER_PHOTO_TYPES_MESSAGE = "Ảnh đồng hồ chỉ nhận JPG, PNG hoặc WebP";
    static final int MAX_NAME_LENGTH = 200;

    private final DocumentRepository documentRepository;
    private final DocumentStorage storage;
    private final TenantRepository tenantRepository;
    private final ContractRepository contractRepository;
    private final MeterReadingRepository meterReadingRepository;
    private final InvoiceRepository invoiceRepository;
    private final Clock clock;

    private static final DateTimeFormatter MONTH_YEAR = DateTimeFormatter.ofPattern("MM/yyyy");

    @PersistenceContext
    private EntityManager entityManager;

    public DocumentService(DocumentRepository documentRepository, DocumentStorage storage,
            TenantRepository tenantRepository, ContractRepository contractRepository,
            MeterReadingRepository meterReadingRepository, InvoiceRepository invoiceRepository, Clock clock) {
        this.documentRepository = documentRepository;
        this.storage = storage;
        this.tenantRepository = tenantRepository;
        this.contractRepository = contractRepository;
        this.meterReadingRepository = meterReadingRepository;
        this.invoiceRepository = invoiceRepository;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<DocumentResponse> list(OwnerType ownerType, Long ownerId) {
        requireOwner(ownerType, ownerId);
        return documentRepository.findByOwnerTypeAndOwnerIdOrderByUploadedAtDescIdDesc(ownerType, ownerId).stream()
                .map(DocumentService::toResponse)
                .toList();
    }

    @Transactional
    public DocumentResponse upload(OwnerType ownerType, Long ownerId, DocumentKind kind, String originalName,
            String declaredContentType, byte[] bytes) {
        lockOwner(ownerType, ownerId);
        if (kind == null || !ownerType.allows(kind)) {
            throw BusinessException.badRequest("Loại giấy tờ không hợp với " + ownerType.label());
        }
        if (bytes == null || bytes.length == 0) {
            throw BusinessException.badRequest("Tệp trống");
        }
        if (bytes.length > MAX_SIZE_BYTES) {
            throw tooLarge();
        }
        FileType type = FileType.detect(bytes)
                .filter(detected -> detected.matchesDeclared(declaredContentType))
                .orElseThrow(() -> BusinessException.badRequest(ownerType.imagesOnly()
                        ? METER_PHOTO_TYPES_MESSAGE : "Chỉ nhận ảnh JPG, PNG, WebP hoặc PDF"));
        if (ownerType.imagesOnly() && type == FileType.PDF) {
            throw BusinessException.badRequest(METER_PHOTO_TYPES_MESSAGE);
        }

        List<Document> replaced = kind.isSingleSlot()
                ? documentRepository.findByOwnerTypeAndOwnerIdAndKind(ownerType, ownerId, kind)
                : List.of();
        long remaining = documentRepository.countByOwnerTypeAndOwnerId(ownerType, ownerId) - replaced.size();
        if (remaining >= MAX_PER_OWNER) {
            throw BusinessException.badRequest("Mỗi hồ sơ lưu tối đa " + MAX_PER_OWNER + " giấy tờ");
        }

        String storedName = storage.write(bytes, type);
        onRollback(() -> storage.deleteQuietly(storedName));

        documentRepository.deleteAll(replaced);
        replaced.forEach(old -> afterCommit(() -> storage.deleteQuietly(old.getStoredName())));

        Document document = documentRepository.save(new Document(ownerType, ownerId, kind,
                sanitizeName(originalName, type), storedName, type.contentType(), bytes.length,
                LocalDateTime.now(clock).truncatedTo(ChronoUnit.SECONDS)));
        return toResponse(document);
    }

    /** The file to send back; 404 when the row or the file on disk is missing (also if it vanishes while we read it). */
    @Transactional(readOnly = true)
    public DocumentContent content(Long id) {
        Document document = getEntity(id);
        FileType type = FileType.fromContentType(document.getContentType());
        try {
            // Read whole (≤ 5 MB) instead of streaming: a file deleted mid-response becomes a clean 404, not a 500.
            byte[] bytes = Files.readAllBytes(storage.resolve(document.getStoredName()));
            return new DocumentContent(bytes, type, downloadName(document.getOriginalName(), type));
        } catch (NoSuchFileException | FileNotFoundException e) {
            throw BusinessException.notFound("Không tìm thấy tệp của giấy tờ này");
        } catch (IOException e) {
            throw new UncheckedIOException("Could not read document", e);
        }
    }

    /**
     * Name for Content-Disposition: the sanitised original name with exactly one extension — the one of the type we
     * detected — so "hopdong.bat" or "x.html.pdf" can never be saved as something the OS would run / render as HTML.
     * Other dots in the base become "_"; an empty base becomes "giay-to".
     */
    static String downloadName(String originalName, FileType type) {
        String name = originalName == null ? "" : originalName.strip();
        int dot = name.lastIndexOf('.');
        String base = dot >= 0 ? name.substring(0, dot) : name;
        base = base.replace('.', '_').strip();
        if (base.isEmpty() || base.chars().allMatch(c -> c == '_')) {
            base = "giay-to";
        }
        return base + "." + type.extension();
    }

    /**
     * Removes the row, then the file after commit. A file already missing on disk is not an error.
     * Takes the owner's lock first (every owner type, like upload), then checks the row is still there: a delete that
     * waited for a replacing upload (or for the owner's deletion) gets a clean 404 instead of a failed DELETE (500).
     */
    @Transactional
    public void delete(Long id) {
        Document document = getEntity(id);
        Object owner = lockOwnerRow(document.getOwnerType(), document.getOwnerId());
        // existsById runs a query, so it sees what the transaction we waited for committed
        if (owner == null || !documentRepository.existsById(id)) {
            throw documentNotFound();
        }
        if (owner instanceof MeterReading reading) {
            rejectIfInvoiced(reading);
        }
        documentRepository.delete(document);
        afterCommit(() -> storage.deleteQuietly(document.getStoredName()));
    }

    /**
     * Deletes every document of an owner (used when the tenant is deleted). Must run inside the caller's
     * transaction: if that transaction fails (e.g. the tenant still has contracts) the rows come back and
     * the files are left alone. Takes the owner's lock (same as upload) before listing, so an upload in progress
     * finishes first and its row is deleted too, instead of staying behind as an orphan.
     */
    @Transactional
    public void deleteAllFor(OwnerType ownerType, Long ownerId) {
        lockOwnerRow(ownerType, ownerId);
        List<Document> documents = documentRepository.findByOwnerTypeAndOwnerIdOrderByUploadedAtDescIdDesc(ownerType, ownerId);
        documentRepository.deleteAll(documents);
        documents.forEach(document -> afterCommit(() -> storage.deleteQuietly(document.getStoredName())));
    }

    private Document getEntity(Long id) {
        return documentRepository.findById(id).orElseThrow(DocumentService::documentNotFound);
    }

    private static BusinessException documentNotFound() {
        return BusinessException.notFound("Không tìm thấy giấy tờ");
    }

    /**
     * Locks the owner's row (SELECT ... FOR UPDATE, H2 supports it) until the transaction ends, so two uploads for
     * the same tenant / contract run one after the other: the single ID_FRONT / ID_BACK slot and the cap of 10 are
     * checked against committed data. (H2 has no partial unique index for "one ID_FRONT per tenant", hence the lock.)
     */
    private void lockOwner(OwnerType ownerType, Long ownerId) {
        Object owner = lockOwnerRow(ownerType, ownerId);
        if (owner == null) {
            throw ownerNotFound(ownerType);
        }
        if (owner instanceof MeterReading reading) {
            rejectIfInvoiced(reading);
        }
    }

    /**
     * The owner's row locked with PESSIMISTIC_WRITE until the transaction ends, or null when it does not exist (any more).
     * Every write path (upload, delete, deleteAllFor) goes through here, so they run one after the other per owner.
     */
    private Object lockOwnerRow(OwnerType ownerType, Long ownerId) {
        Class<?> entity = switch (ownerType) {
            case TENANT -> Tenant.class;
            case CONTRACT -> Contract.class;
            case READING -> MeterReading.class;
        };
        return entityManager.find(entity, ownerId, LockModeType.PESSIMISTIC_WRITE);
    }

    /**
     * Same rule as editing the reading (ReadingService.rejectIfLocked): once the room has an invoice for this month or a
     * later one, the reading is final and so are its photos — they can be viewed but not replaced or deleted.
     */
    private void rejectIfInvoiced(MeterReading reading) {
        Long roomId = reading.getRoom().getId();
        invoiceRepository.findPeriodsFrom(roomId, reading.getPeriod(), Limit.of(1)).stream().findFirst()
                .ifPresent(invoicePeriod -> {
                    throw BusinessException.conflict("Đã lập hoá đơn tháng " + invoicePeriod.format(MONTH_YEAR)
                            + " cho phòng " + reading.getRoom().getCode() + ". Xoá hoá đơn trước khi sửa ảnh đồng hồ.");
                });
    }

    /** Number of documents of each owner in ownerIds (owners without any are absent), in one query. */
    @Transactional(readOnly = true)
    public Map<Long, Long> countByOwners(OwnerType ownerType, Collection<Long> ownerIds) {
        Map<Long, Long> counts = new HashMap<>();
        if (ownerIds.isEmpty()) {
            return counts;
        }
        for (Object[] row : documentRepository.countByOwnerIds(ownerType, ownerIds)) {
            counts.put((Long) row[0], (Long) row[1]);
        }
        return counts;
    }

    private static BusinessException ownerNotFound(OwnerType ownerType) {
        return BusinessException.notFound(switch (ownerType) {
            case TENANT -> "Không tìm thấy người thuê";
            case CONTRACT -> "Không tìm thấy hợp đồng";
            case READING -> "Không tìm thấy chỉ số điện nước";
        });
    }

    private void requireOwner(OwnerType ownerType, Long ownerId) {
        boolean exists = switch (ownerType) {
            case TENANT -> tenantRepository.existsById(ownerId);
            case CONTRACT -> contractRepository.existsById(ownerId);
            case READING -> meterReadingRepository.existsById(ownerId);
        };
        if (!exists) {
            throw ownerNotFound(ownerType);
        }
    }

    static BusinessException tooLarge() {
        return new BusinessException(HttpStatus.CONTENT_TOO_LARGE, "Tệp quá lớn (tối đa 5 MB)");
    }

    /**
     * Keeps only the last path segment of the name the browser sent, drops control characters and
     * characters that are unsafe in file names / headers, and limits the length. Display only.
     */
    static String sanitizeName(String originalName, FileType type) {
        String name = originalName == null ? "" : originalName;
        int slash = Math.max(name.lastIndexOf('/'), name.lastIndexOf('\\'));
        name = name.substring(slash + 1);
        StringBuilder clean = new StringBuilder();
        name.codePoints()
                .filter(cp -> !Character.isISOControl(cp) && "\"<>:*?|".indexOf(cp) < 0
                        && Character.getType(cp) != Character.FORMAT)
                .forEach(clean::appendCodePoint);
        name = clean.toString().strip();
        if (name.isEmpty() || name.equals(".") || name.equals("..")) {
            name = "giay-to." + type.extension();
        }
        if (name.length() > MAX_NAME_LENGTH) {
            int end = MAX_NAME_LENGTH;
            if (Character.isHighSurrogate(name.charAt(end - 1))) {
                end--;
            }
            name = name.substring(0, end);
        }
        return name;
    }

    private static void afterCommit(Runnable action) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            action.run();
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                action.run();
            }
        });
    }

    private static void onRollback(Runnable action) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status != STATUS_COMMITTED) {
                    action.run();
                }
            }
        });
    }

    private static DocumentResponse toResponse(Document document) {
        return new DocumentResponse(document.getId(), document.getKind(), document.getOriginalName(),
                document.getContentType(), document.getSizeBytes(), document.getUploadedAt());
    }

    /** A file ready to be streamed back. */
    public record DocumentContent(byte[] bytes, FileType type, String fileName) {
    }
}
