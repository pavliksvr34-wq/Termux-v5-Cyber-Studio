package com.pavliksvr34.cyberstudio.companion;

/**
 * Narrow adapter for the inspected Termux DocumentsProvider, whose document IDs are absolute HOME paths.
 * Callers must first obtain the ID from a user-selected content URI and successfully query that URI.
 * Unknown IDs/providers fail closed; a SAF URI is never passed to RUN_COMMAND as a path.
 */
public final class TermuxHomeDocument {

    public static final String HOME_PATH = "/data/data/com.termux/files/home";
    public static final int MAX_DOCUMENT_ID_CHARS = 2048;
    public static final int MAX_SCRIPT_NAME_CHARS = 96;

    public enum Interpreter {
        PYTHON("python", "/data/data/com.termux/files/usr/bin/python", "Run Python script"),
        NODE("node", "/data/data/com.termux/files/usr/bin/node", "Run Node.js script");

        public final String id;
        public final String executable;
        public final String label;

        Interpreter(String id, String executable, String label) {
            this.id = id;
            this.executable = executable;
            this.label = label;
        }
    }

    private TermuxHomeDocument() { }

    /** Returns the unchanged path only when it is a plain descendant of the known Termux HOME root. */
    public static String validateHomeDocumentId(String documentId) {
        if (documentId == null || documentId.isEmpty() || documentId.length() > MAX_DOCUMENT_ID_CHARS) return null;
        if (!documentId.equals(HOME_PATH) && !documentId.startsWith(HOME_PATH + "/")) return null;
        if (documentId.length() > HOME_PATH.length() && documentId.charAt(HOME_PATH.length()) != '/') return null;
        if (!documentId.equals(HOME_PATH) && documentId.endsWith("/")) return null;
        if (documentId.indexOf('\\') >= 0) return null;

        String relative = documentId.equals(HOME_PATH) ? "" : documentId.substring(HOME_PATH.length() + 1);
        if (relative.isEmpty()) return documentId;
        String[] components = relative.split("/", -1);
        for (String component : components) {
            if (component.isEmpty() || ".".equals(component) || "..".equals(component)) return null;
            for (int index = 0; index < component.length(); index++) {
                char character = component.charAt(index);
                if (character < 0x20 || (character >= 0x7f && character <= 0x9f)
                    || (character >= 0x202a && character <= 0x202e)
                    || (character >= 0x2066 && character <= 0x2069)) return null;
            }
        }
        return documentId;
    }

    public static Interpreter interpreterForFileName(String fileName) {
        if (fileName == null || fileName.isEmpty() || fileName.length() > MAX_SCRIPT_NAME_CHARS) return null;
        if (fileName.endsWith(".py")) return Interpreter.PYTHON;
        if (fileName.endsWith(".js")) return Interpreter.NODE;
        return null;
    }

    /** Ensures the selected ID represents a non-root file with one of the fixed script suffixes. */
    public static String validateScriptPath(String documentId, String displayName) {
        String validId = validateHomeDocumentId(documentId);
        if (validId == null || validId.equals(HOME_PATH)) return null;
        Interpreter interpreter = interpreterForFileName(displayName);
        if (interpreter == null || !FileWriteRequest.isValidName(displayName)) return null;
        String finalComponent = validId.substring(validId.lastIndexOf('/') + 1);
        return finalComponent.equals(displayName) ? validId : null;
    }
}
