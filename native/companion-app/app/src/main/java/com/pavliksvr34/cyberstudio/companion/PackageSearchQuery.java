package com.pavliksvr34.cyberstudio.companion;

/** Validation for the one typed, read-only apt-cache search term accepted by the wrapper. */
public final class PackageSearchQuery {

    public static final int MIN_LENGTH = 2;
    public static final int MAX_LENGTH = 64;

    private PackageSearchQuery() { }

    /** Returns a normalized literal term, or null when input is outside the small safe alphabet. */
    public static String normalize(String rawQuery) {
        if (rawQuery == null || rawQuery.length() > MAX_LENGTH) return null;
        int start = 0;
        int end = rawQuery.length();
        while (start < end && rawQuery.charAt(start) == ' ') start++;
        while (end > start && rawQuery.charAt(end - 1) == ' ') end--;
        int trimmedLength = end - start;
        if (trimmedLength < MIN_LENGTH || trimmedLength > MAX_LENGTH || rawQuery.charAt(start) == '-') return null;

        StringBuilder normalized = new StringBuilder(trimmedLength);
        boolean previousWasSpace = false;
        for (int i = start; i < end; i++) {
            char character = rawQuery.charAt(i);
            if (character == ' ') {
                if (!previousWasSpace) normalized.append(' ');
                previousWasSpace = true;
                continue;
            }
            boolean asciiLetter = (character >= 'A' && character <= 'Z') || (character >= 'a' && character <= 'z');
            boolean asciiDigit = character >= '0' && character <= '9';
            if (!asciiLetter && !asciiDigit && character != '-' && character != '_') return null;
            normalized.append(character);
            previousWasSpace = false;
        }
        return normalized.length() < MIN_LENGTH ? null : normalized.toString();
    }
}
