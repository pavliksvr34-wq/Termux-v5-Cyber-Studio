package com.pavliksvr34.cyberstudio.companion;

import java.nio.charset.StandardCharsets;

/** Bounded plain-text file data for one SAF create-only operation; it is never a command. */
public final class FileWriteRequest {

    public static final int MAX_NAME_CHARS = 96;
    public static final int MAX_CONTENT_BYTES = 32 * 1024;

    private final String fileName;
    private final String content;
    private final byte[] utf8Bytes;

    private FileWriteRequest(String fileName, String content, byte[] utf8Bytes) {
        this.fileName = fileName;
        this.content = content;
        this.utf8Bytes = utf8Bytes.clone();
    }

    public static FileWriteRequest create(String rawFileName, String rawContent) {
        if (!isValidName(rawFileName) || rawContent == null) return null;
        if (rawContent.length() > MAX_CONTENT_BYTES) return null;
        if (!hasSafeTextCharacters(rawContent)) return null;
        byte[] encoded = rawContent.getBytes(StandardCharsets.UTF_8);
        if (encoded.length > MAX_CONTENT_BYTES) return null;
        return new FileWriteRequest(rawFileName, rawContent, encoded);
    }

    public static boolean isValidName(String value) {
        if (value == null || value.isEmpty() || value.length() > MAX_NAME_CHARS || value.endsWith(".")) return false;
        if (!isAsciiAlphaNumeric(value.charAt(0))) return false;
        for (int index = 1; index < value.length(); index++) {
            char character = value.charAt(index);
            if (!isAsciiAlphaNumeric(character) && character != '_' && character != '-' && character != '.') return false;
        }
        return !".".equals(value) && !"..".equals(value);
    }

    private static boolean hasSafeTextCharacters(String value) {
        for (int index = 0; index < value.length(); index++) {
            char character = value.charAt(index);
            if (Character.isHighSurrogate(character)) {
                if (index + 1 >= value.length() || !Character.isLowSurrogate(value.charAt(index + 1))) return false;
                index++;
                continue;
            }
            if (Character.isLowSurrogate(character)) return false;
            if ((character < 0x20 && character != '\n' && character != '\r' && character != '\t')
                || (character >= 0x7f && character <= 0x9f)
                || (character >= 0x202a && character <= 0x202e)
                || (character >= 0x2066 && character <= 0x2069)) {
                return false;
            }
        }
        return true;
    }

    private static boolean isAsciiAlphaNumeric(char character) {
        return (character >= 'a' && character <= 'z')
            || (character >= 'A' && character <= 'Z')
            || (character >= '0' && character <= '9');
    }

    public String fileName() {
        return fileName;
    }

    public String content() {
        return content;
    }

    public byte[] utf8Bytes() {
        return utf8Bytes.clone();
    }

    public int byteLength() {
        return utf8Bytes.length;
    }

    public String summary() {
        return "Write text file: " + fileName + " (" + utf8Bytes.length + " UTF-8 bytes)";
    }
}
