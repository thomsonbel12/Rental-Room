package com.example.rentalroom.document;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.UUID;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Reads and writes document files in one folder outside the web root (default {@code data/uploads}).
 * File names are always "random UUID + our extension", so a user-supplied name can never become a path.
 */
@Component
public class DocumentStorage {

    private static final Logger log = LoggerFactory.getLogger(DocumentStorage.class);

    /** What a stored name must look like; anything else (e.g. a tampered DB row) is refused. */
    private static final Pattern STORED_NAME = Pattern.compile("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(jpg|png|webp|pdf)");

    private final Path root;

    public DocumentStorage(@Value("${app.documents.dir:data/uploads}") String dir) {
        this.root = Path.of(dir).toAbsolutePath().normalize();
    }

    /** Writes the bytes under a new random name and returns that name. */
    public String write(byte[] bytes, FileType type) {
        String storedName = UUID.randomUUID() + "." + type.extension();
        try {
            Files.createDirectories(root);
            Files.write(resolve(storedName), bytes, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);
        } catch (IOException e) {
            throw new UncheckedIOException("Could not store document", e);
        }
        return storedName;
    }

    /** Path of a stored file; it may not exist (deleted by hand). */
    public Path resolve(String storedName) {
        if (storedName == null || !STORED_NAME.matcher(storedName).matches()) {
            throw new IllegalArgumentException("Invalid stored document name");
        }
        Path path = root.resolve(storedName).normalize();
        if (!path.getParent().equals(root)) {
            throw new IllegalArgumentException("Invalid stored document name");
        }
        return path;
    }

    /** Deletes the file; a file that is already gone is fine. Never throws: a leftover file is only logged. */
    public void deleteQuietly(String storedName) {
        try {
            Files.deleteIfExists(resolve(storedName));
        } catch (IOException | IllegalArgumentException e) {
            log.warn("Could not delete document file {}", storedName, e);
        }
    }
}
