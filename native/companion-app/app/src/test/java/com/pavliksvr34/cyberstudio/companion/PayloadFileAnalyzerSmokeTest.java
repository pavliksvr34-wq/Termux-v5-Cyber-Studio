package com.pavliksvr34.cyberstudio.companion;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

public final class PayloadFileAnalyzerSmokeTest {
    private static int assertions;

    public static void main(String[] args) throws Exception {
        testHashesAndMetadata();
        testKnownSignatures();
        testEmptyFile();
        testMetadataBounds();
        testHeaderBound();
        testHardByteLimit();
        testExactByteLimitIsConservative();
        testReadFailurePropagates();
        testNullInput();
        System.out.println("PASS: " + assertions + " payload-analyzer assertions (hashes, signatures, metadata, read errors, header cap, and exact/over byte limits)");
    }

    private static void testHashesAndMetadata() throws IOException {
        byte[] bytes = "123456789".getBytes(StandardCharsets.US_ASCII);
        PayloadFileAnalyzer.Analysis analysis = analyze(bytes, "report\n\u202E.txt", "text/plain", bytes.length);
        check(analysis.hashComplete, "short file should be completely hashed");
        check(!analysis.limitReached, "short file should not reach the byte cap");
        equal(9L, analysis.bytesRead, "bytes read");
        equal(9L, analysis.reportedSize, "reported size");
        equal("15e2b0d3c33891ebb0f1ef609ec419420c20e320ce94c65fbc8c3312448eb225", analysis.sha256, "SHA-256");
        equal("CBF43926", analysis.crc32, "CRC-32");
        equal("unknown", analysis.detectedFormat, "unrecognized signature");
        equal("31 32 33 34 35 36 37 38 39", analysis.headerHex, "bounded header hex");
        check(!analysis.displayName.contains("\n"), "display name control characters should be removed");
        check(!analysis.displayName.contains("\u202E"), "display name bidi formatting controls should be removed");
        equal("text/plain", analysis.declaredMimeType, "declared MIME type");
    }

    private static void testKnownSignatures() throws IOException {
        checkFormat("png", new byte[] {(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10});
        checkFormat("zip", new byte[] {'P', 'K', 3, 4});
        checkFormat("bzip2", new byte[] {'B', 'Z', 'h', '9'});
        checkFormat("gzip", new byte[] {(byte) 0x1F, (byte) 0x8B});
        checkFormat("pdf", "%PDF-1.7".getBytes(StandardCharsets.US_ASCII));
        checkFormat("jpeg", new byte[] {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF});
        checkFormat("elf", new byte[] {0x7F, 'E', 'L', 'F'});
        checkFormat("pe", new byte[] {'M', 'Z'});
        checkFormat("webp", new byte[] {'R','I','F','F',0,0,0,0,'W','E','B','P'});
    }

    private static void testEmptyFile() throws IOException {
        PayloadFileAnalyzer.Analysis analysis = analyze(new byte[0], "empty", null, 0);
        check(analysis.hashComplete, "empty file should be complete");
        equal("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", analysis.sha256, "empty-file SHA-256");
        equal("00000000", analysis.crc32, "empty-file CRC-32");
        equal("", analysis.headerHex, "empty header");
        equal("", analysis.declaredMimeType, "missing MIME type");
    }

    private static void testMetadataBounds() throws IOException {
        StringBuilder name = new StringBuilder();
        for (int i = 0; i < 300; i++) name.append('n');
        PayloadFileAnalyzer.Analysis analysis = analyze(new byte[] {1}, name.toString(), "x".repeat(180), -1);
        equal(180, analysis.displayName.length(), "display name length cap");
        equal(120, analysis.declaredMimeType.length(), "MIME type length cap");
        equal(-1L, analysis.reportedSize, "unknown reported size");
    }

    private static void testHeaderBound() throws IOException {
        byte[] bytes = new byte[PayloadFileAnalyzer.HEADER_BYTES + 16];
        for (int i = 0; i < bytes.length; i++) bytes[i] = (byte) i;
        PayloadFileAnalyzer.Analysis analysis = analyze(bytes, "header.bin", null, bytes.length);
        equal(PayloadFileAnalyzer.HEADER_BYTES, analysis.headerHex.split(" ").length, "header byte count cap");
        equal(PayloadFileAnalyzer.HEADER_BYTES * 3 - 1, analysis.headerHex.length(), "header hex text bound");
        equal((long) bytes.length, analysis.bytesRead, "complete file is still hashed past header cap");
        check(analysis.hashComplete, "header truncation must not truncate full-file hashing");
    }

    private static void testHardByteLimit() throws IOException {
        CountingInputStream input = new CountingInputStream((long) PayloadFileAnalyzer.MAX_BYTES + 1L);
        PayloadFileAnalyzer.Analysis analysis = PayloadFileAnalyzer.analyze(input, "large.bin", "application/octet-stream", input.remaining);
        equal((long) PayloadFileAnalyzer.MAX_BYTES, analysis.bytesRead, "maximum bytes read");
        check(analysis.limitReached, "larger file should be marked limited");
        check(!analysis.hashComplete, "capped file must not claim a full hash");
        equal("", analysis.sha256, "no partial SHA-256 exposed as a full digest");
        equal("", analysis.crc32, "no partial CRC exposed as a full checksum");
        equal((long) 1, input.remaining, "analyzer must stop at the exact cap without reading another byte");
    }

    private static void testExactByteLimitIsConservative() throws IOException {
        CountingInputStream input = new CountingInputStream(PayloadFileAnalyzer.MAX_BYTES);
        PayloadFileAnalyzer.Analysis analysis = PayloadFileAnalyzer.analyze(input, "exact-limit.bin", null, input.remaining);
        equal((long) PayloadFileAnalyzer.MAX_BYTES, analysis.bytesRead, "exact-cap bytes read");
        check(analysis.limitReached, "exact-cap file should conservatively report that the cap was reached");
        check(!analysis.hashComplete, "without probing beyond the cap, exact-cap EOF cannot be confirmed");
        equal((long) 0, input.remaining, "exact-cap analysis consumes no byte beyond the limit");
        equal("", analysis.sha256, "exact-cap partial hash is not presented as complete");
    }

    private static void testReadFailurePropagates() {
        assertions++;
        InputStream failing = new InputStream() {
            private int remaining = 12;
            @Override public int read() throws IOException {
                if (remaining-- <= 0) throw new IOException("synthetic provider failure");
                return 0x41;
            }
            @Override public int read(byte[] buffer, int offset, int length) throws IOException {
                if (remaining <= 0) throw new IOException("synthetic provider failure");
                int count = Math.min(length, remaining);
                for (int i = 0; i < count; i++) buffer[offset + i] = 0x41;
                remaining -= count;
                return count;
            }
        };
        try {
            PayloadFileAnalyzer.analyze(failing, "partial.bin", null, -1);
            throw new AssertionError("provider read failure should not produce a complete analysis");
        } catch (IOException expected) {
            // The SAF caller translates provider errors to a stable UI message.
        }
    }

    private static void testNullInput() {
        assertions++;
        try {
            PayloadFileAnalyzer.analyze(null, "x", null, 0);
            throw new AssertionError("null input should be rejected");
        } catch (IllegalArgumentException expected) {
            // Expected: invalid caller input is not treated as an empty file.
        } catch (IOException unexpected) {
            throw new AssertionError(unexpected);
        }
    }

    private static void checkFormat(String expected, byte[] bytes) throws IOException {
        PayloadFileAnalyzer.Analysis analysis = analyze(bytes, "sample", "application/octet-stream", bytes.length);
        equal(expected, analysis.detectedFormat, expected + " signature");
        check(analysis.hashComplete, expected + " signature sample should be completely hashed");
    }

    private static PayloadFileAnalyzer.Analysis analyze(byte[] bytes, String name, String mime, long reportedSize) throws IOException {
        return PayloadFileAnalyzer.analyze(new ByteArrayInputStream(bytes), name, mime, reportedSize);
    }

    private static void check(boolean condition, String message) {
        assertions++;
        if (!condition) throw new AssertionError(message);
    }

    private static void equal(Object expected, Object actual, String message) {
        assertions++;
        if (expected == null ? actual != null : !expected.equals(actual)) {
            throw new AssertionError(message + ": expected <" + expected + "> but was <" + actual + ">");
        }
    }

    private static final class CountingInputStream extends InputStream {
        long remaining;
        CountingInputStream(long remaining) { this.remaining = remaining; }
        @Override public int read() {
            if (remaining <= 0) return -1;
            remaining--;
            return 0x41;
        }
        @Override public int read(byte[] buffer, int offset, int length) {
            if (remaining <= 0) return -1;
            int count = (int) Math.min(length, remaining);
            for (int i = 0; i < count; i++) buffer[offset + i] = 0x41;
            remaining -= count;
            return count;
        }
    }
}
