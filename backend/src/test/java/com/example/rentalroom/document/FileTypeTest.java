package com.example.rentalroom.document;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class FileTypeTest {

    @Test
    void detectsEachAcceptedTypeByMagicBytes() {
        assertThat(FileType.detect(new byte[] {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0})).contains(FileType.JPEG);
        assertThat(FileType.detect(new byte[] {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A})).contains(FileType.PNG);
        assertThat(FileType.detect("RIFF\0\0\0\0WEBPVP8 ".getBytes())).contains(FileType.WEBP);
        assertThat(FileType.detect("%PDF-1.4".getBytes())).contains(FileType.PDF);
    }

    @Test
    void rejectsOtherOrTruncatedContent() {
        assertThat(FileType.detect("MZ\u0090\0".getBytes())).isEmpty();
        assertThat(FileType.detect("RIFF\0\0\0\0WAVE".getBytes())).isEmpty();
        assertThat(FileType.detect(new byte[] {(byte) 0xFF, (byte) 0xD8})).isEmpty();
        assertThat(FileType.detect("<svg></svg>".getBytes())).isEmpty();
        assertThat(FileType.detect(new byte[0])).isEmpty();
    }

    @Test
    void declaredTypeMustMatchDetectedType() {
        assertThat(FileType.JPEG.matchesDeclared("image/jpeg")).isTrue();
        assertThat(FileType.JPEG.matchesDeclared("image/jpg")).isTrue();
        assertThat(FileType.PNG.matchesDeclared("IMAGE/PNG")).isTrue();
        assertThat(FileType.PNG.matchesDeclared("application/pdf")).isFalse();
        assertThat(FileType.PDF.matchesDeclared(null)).isFalse();
    }

    @Test
    void sanitizedNameFallsBackWhenNothingIsLeft() {
        assertThat(DocumentService.sanitizeName("../..", FileType.PDF)).isEqualTo("giay-to.pdf");
        assertThat(DocumentService.sanitizeName(null, FileType.PNG)).isEqualTo("giay-to.png");
        assertThat(DocumentService.sanitizeName("a".repeat(300), FileType.PNG)).hasSize(200);
        assertThat(DocumentService.sanitizeName("C:\\Users\\An\\CCCD mặt trước.jpg", FileType.JPEG))
                .isEqualTo("CCCD mặt trước.jpg");
    }
}
