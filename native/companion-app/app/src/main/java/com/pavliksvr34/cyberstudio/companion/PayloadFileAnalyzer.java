package com.pavliksvr34.cyberstudio.companion;

import java.io.IOException;
import java.io.InputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Locale;
import java.util.zip.CRC32;

/** Bounded, read-only file facts for a URI explicitly selected by the user. */
public final class PayloadFileAnalyzer {

    public static final int MAX_BYTES = 32 * 1024 * 1024;
    public static final int HEADER_BYTES = 64;
    private static final int BUFFER_BYTES = 8192;

    private PayloadFileAnalyzer() { }

    public static Analysis analyze(InputStream input, String displayName, String declaredMimeType, long reportedSize)
        throws IOException {
        if (input == null) throw new IllegalArgumentException("input is required");

        final MessageDigest digest;
        try {
            digest = MessageDigest.getInstance("SHA-256");
        } catch (NoSuchAlgorithmException impossible) {
            throw new IllegalStateException("SHA-256 is unavailable", impossible);
        }

        byte[] buffer = new byte[BUFFER_BYTES];
        byte[] header = new byte[HEADER_BYTES];
        CRC32 crc32 = new CRC32();
        int headerLength = 0;
        long bytesRead = 0;
        boolean reachedEof = false;

        while (bytesRead < MAX_BYTES) {
            int requested = (int) Math.min(buffer.length, MAX_BYTES - bytesRead);
            int count = input.read(buffer, 0, requested);
            if (count < 0) {
                reachedEof = true;
                break;
            }
            if (count == 0) {
                int value = input.read();
                if (value < 0) {
                    reachedEof = true;
                    break;
                }
                buffer[0] = (byte) value;
                count = 1;
            }

            digest.update(buffer, 0, count);
            crc32.update(buffer, 0, count);
            int copyLength = Math.min(count, HEADER_BYTES - headerLength);
            if (copyLength > 0) {
                System.arraycopy(buffer, 0, header, headerLength, copyLength);
                headerLength += copyLength;
            }
            bytesRead += count;
        }

        // Do not read beyond the cap, even to probe for EOF. A capped result never claims a full hash.
        boolean limitReached = !reachedEof && bytesRead >= MAX_BYTES;
        boolean hashComplete = reachedEof;
        String sha256 = hashComplete ? toHex(digest.digest()) : "";
        String crc = hashComplete ? String.format(Locale.ROOT, "%08X", crc32.getValue()) : "";

        return new Analysis(
            cleanMetadata(displayName, 180),
            cleanMetadata(declaredMimeType, 120),
            Math.max(-1, reportedSize),
            bytesRead,
            hashComplete,
            limitReached,
            sha256,
            crc,
            detectFormat(header, headerLength),
            headerToHex(header, headerLength)
        );
    }

    private static String detectFormat(byte[] bytes, int length) {
        if (length >= 8
            && unsigned(bytes[0]) == 0x89 && bytes[1] == 'P' && bytes[2] == 'N' && bytes[3] == 'G'
            && unsigned(bytes[4]) == 0x0D && unsigned(bytes[5]) == 0x0A
            && unsigned(bytes[6]) == 0x1A && unsigned(bytes[7]) == 0x0A) return "png";
        if (length >= 12 && asciiAt(bytes, 0, "RIFF") && asciiAt(bytes, 8, "WEBP")) return "webp";
        if (length >= 4 && unsigned(bytes[0]) == 0x50 && unsigned(bytes[1]) == 0x4B
            && ((unsigned(bytes[2]) == 0x03 && unsigned(bytes[3]) == 0x04)
                || (unsigned(bytes[2]) == 0x05 && unsigned(bytes[3]) == 0x06)
                || (unsigned(bytes[2]) == 0x07 && unsigned(bytes[3]) == 0x08))) return "zip";
        if (length >= 4 && asciiAt(bytes, 0, "BZh") && bytes[3] >= '1' && bytes[3] <= '9') return "bzip2";
        if (length >= 2 && unsigned(bytes[0]) == 0x1F && unsigned(bytes[1]) == 0x8B) return "gzip";
        if (length >= 5 && asciiAt(bytes, 0, "%PDF-")) return "pdf";
        if (length >= 3 && unsigned(bytes[0]) == 0xFF && unsigned(bytes[1]) == 0xD8 && unsigned(bytes[2]) == 0xFF) return "jpeg";
        if (length >= 4 && unsigned(bytes[0]) == 0x7F && asciiAt(bytes, 1, "ELF")) return "elf";
        if (length >= 2 && bytes[0] == 'M' && bytes[1] == 'Z') return "pe";
        return "unknown";
    }

    private static boolean asciiAt(byte[] bytes, int offset, String expected) {
        if (bytes == null || offset < 0 || offset + expected.length() > bytes.length) return false;
        for (int i = 0; i < expected.length(); i++) {
            if (bytes[offset + i] != (byte) expected.charAt(i)) return false;
        }
        return true;
    }

    private static int unsigned(byte value) {
        return value & 0xFF;
    }

    private static String headerToHex(byte[] header, int length) {
        StringBuilder output = new StringBuilder(length * 3);
        for (int i = 0; i < length; i++) {
            if (i > 0) output.append(' ');
            output.append(String.format(Locale.ROOT, "%02X", unsigned(header[i])));
        }
        return output.toString();
    }

    private static String toHex(byte[] bytes) {
        StringBuilder output = new StringBuilder(bytes.length * 2);
        for (byte value : bytes) output.append(String.format(Locale.ROOT, "%02x", unsigned(value)));
        return output.toString();
    }

    private static String cleanMetadata(String value, int maxLength) {
        if (value == null) return "";
        StringBuilder clean = new StringBuilder(Math.min(value.length(), maxLength));
        for (int i = 0; i < value.length() && clean.length() < maxLength; i++) {
            char character = value.charAt(i);
            int characterType = Character.getType(character);
            boolean unsafeControl = Character.isISOControl(character)
                || characterType == Character.FORMAT
                || characterType == Character.LINE_SEPARATOR
                || characterType == Character.PARAGRAPH_SEPARATOR;
            clean.append(unsafeControl ? ' ' : character);
        }
        return clean.toString().trim();
    }

    public static final class Analysis {
        public final String displayName;
        public final String declaredMimeType;
        public final long reportedSize;
        public final long bytesRead;
        public final boolean hashComplete;
        public final boolean limitReached;
        public final String sha256;
        public final String crc32;
        public final String detectedFormat;
        public final String headerHex;

        private Analysis(
            String displayName,
            String declaredMimeType,
            long reportedSize,
            long bytesRead,
            boolean hashComplete,
            boolean limitReached,
            String sha256,
            String crc32,
            String detectedFormat,
            String headerHex
        ) {
            this.displayName = displayName;
            this.declaredMimeType = declaredMimeType;
            this.reportedSize = reportedSize;
            this.bytesRead = bytesRead;
            this.hashComplete = hashComplete;
            this.limitReached = limitReached;
            this.sha256 = sha256;
            this.crc32 = crc32;
            this.detectedFormat = detectedFormat;
            this.headerHex = headerHex;
        }
    }
}
