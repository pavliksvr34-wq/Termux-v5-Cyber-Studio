package com.pavliksvr34.cyberstudio.companion;

/** Validation for one package identifier passed to the fixed read-only apt-cache show action. */
public final class PackageName {

    public static final int MAX_LENGTH = 64;

    private PackageName() { }

    /** Returns the unchanged package name, or null when input is not a single safe identifier. */
    public static String normalize(String rawName) {
        if (rawName == null || rawName.isEmpty() || rawName.length() > MAX_LENGTH) return null;
        if (!isLowercaseLetterOrDigit(rawName.charAt(0))) return null;
        for (int i = 1; i < rawName.length(); i++) {
            char character = rawName.charAt(i);
            if (!isLowercaseLetterOrDigit(character)
                && character != '+' && character != '-' && character != '.') {
                return null;
            }
        }
        return rawName;
    }

    private static boolean isLowercaseLetterOrDigit(char character) {
        return (character >= 'a' && character <= 'z') || (character >= '0' && character <= '9');
    }
}
