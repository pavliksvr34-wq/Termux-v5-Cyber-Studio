package com.pavliksvr34.cyberstudio.companion;

/** A selected, revalidated Termux-HOME script for one fixed interpreter and no caller arguments. */
public final class TermuxScriptRequest {

    public static final int MAX_SCRIPT_BYTES = 256 * 1024;
    private final String documentPath;
    private final String displayName;
    private final String sha256;
    private final int byteLength;
    private final TermuxHomeDocument.Interpreter interpreter;

    private TermuxScriptRequest(
        String documentPath,
        String displayName,
        String sha256,
        int byteLength,
        TermuxHomeDocument.Interpreter interpreter
    ) {
        this.documentPath = documentPath;
        this.displayName = displayName;
        this.sha256 = sha256;
        this.byteLength = byteLength;
        this.interpreter = interpreter;
    }

    /** Native SAF adapter is the only caller; no URI/path is accepted from JavaScript. */
    public static TermuxScriptRequest create(
        String documentPath,
        String displayName,
        String sha256,
        int byteLength
    ) {
        String safePath = TermuxHomeDocument.validateScriptPath(documentPath, displayName);
        TermuxHomeDocument.Interpreter interpreter = TermuxHomeDocument.interpreterForFileName(displayName);
        if (safePath == null || interpreter == null || byteLength < 0 || byteLength > MAX_SCRIPT_BYTES) return null;
        if (sha256 == null || !sha256.matches("[0-9a-f]{64}")) return null;
        return new TermuxScriptRequest(safePath, displayName, sha256, byteLength, interpreter);
    }

    public String documentPath() {
        return documentPath;
    }

    public String displayName() {
        return displayName;
    }

    public String sha256() {
        return sha256;
    }

    public int byteLength() {
        return byteLength;
    }

    public TermuxHomeDocument.Interpreter interpreter() {
        return interpreter;
    }

    public String scenarioId() {
        return interpreter == TermuxHomeDocument.Interpreter.PYTHON
            ? FixedScenarioRegistry.SCRIPT_RUN_PYTHON_ID
            : FixedScenarioRegistry.SCRIPT_RUN_NODE_ID;
    }

    public String summary() {
        return interpreter.label + ": " + displayName + " (" + byteLength + " bytes, SHA-256 " + sha256.substring(0, 12) + "…)";
    }
}
