package com.pavliksvr34.cyberstudio.companion;

import java.util.Arrays;

/** JDK-only boundary tests for SAF text writes, fixed starter projects, and selected script requests. */
public final class StateChangeRequestSmokeTest {

    private static int assertions;

    private StateChangeRequestSmokeTest() { }

    public static void main(String[] args) {
        testTextFileRequests();
        testStarterProjects();
        testTermuxHomeDocumentPolicy();
        testSelectedScriptRequests();
        System.out.println("PASS: " + assertions + " bounded state-change request assertions");
    }

    private static void testTextFileRequests() {
        FileWriteRequest request = FileWriteRequest.create("notes.txt", "hello\nTermux");
        notNull(request, "safe plain-text file request should be accepted");
        equal("summary names only the requested file and byte count", "Write text file: notes.txt (12 UTF-8 bytes)", request.summary());
        equal("UTF-8 byte count", 12, request.byteLength());
        byte[] copy = request.utf8Bytes();
        copy[0] = 0;
        equal("file bytes are defensively copied", (byte) 'h', request.utf8Bytes()[0]);

        String exactLimit = "é".repeat(FileWriteRequest.MAX_CONTENT_BYTES / 2);
        equal("exact UTF-8 byte cap accepted", FileWriteRequest.MAX_CONTENT_BYTES,
            FileWriteRequest.create("exact.txt", exactLimit).byteLength());
        isNull(FileWriteRequest.create("oversize.txt", exactLimit + "é"), "UTF-8 content beyond the byte cap rejected");
        isNull(FileWriteRequest.create("../escape.txt", "x"), "path traversal filename rejected");
        isNull(FileWriteRequest.create("a/b.txt", "x"), "slash filename rejected");
        isNull(FileWriteRequest.create("a\\\\b.txt", "x"), "backslash filename rejected");
        isNull(FileWriteRequest.create("two words.txt", "x"), "space filename rejected");
        isNull(FileWriteRequest.create("name.", "x"), "trailing dot filename rejected");
        isNull(FileWriteRequest.create(".hidden", "x"), "leading dot filename rejected");
        isNull(FileWriteRequest.create("n".repeat(FileWriteRequest.MAX_NAME_CHARS + 1), "x"), "oversized filename rejected");
        isNull(FileWriteRequest.create("safe.txt", "before\u0000after"), "NUL in file content rejected");
        isNull(FileWriteRequest.create("safe.txt", "bad\u202eeman.txt"), "bidi override in content rejected");
        isNull(FileWriteRequest.create("safe.txt", "bad\uD800"), "unpaired surrogate in content rejected");
        notNull(FileWriteRequest.create("safe.txt", "tab\tand\nline\r\n"), "ordinary text whitespace accepted");
    }

    private static void testStarterProjects() {
        StarterProjectRequest python = StarterProjectRequest.create("hello-project", StarterTemplateCatalog.PYTHON_HELLO);
        notNull(python, "fixed Python project accepted");
        equal("fixed project file count", 2, python.files().length);
        equal("fixed source filename", "hello.py", python.files()[0].fileName());
        equal("fixed readme filename", "README.md", python.files()[1].fileName());
        equal("project name appears only in readme content", true, python.files()[1].content().contains("# hello-project"));
        equal("project summary is bounded typed metadata", "Create starter project: hello-project (python-hello)", python.summary());
        notNull(StarterProjectRequest.create("node-app", StarterTemplateCatalog.NODE_HELLO), "fixed Node project accepted");
        notNull(StarterProjectRequest.create("cpp-app", StarterTemplateCatalog.CPP_HELLO), "fixed C++ project accepted");
        isNull(StarterProjectRequest.create("../escape", StarterTemplateCatalog.PYTHON_HELLO), "project path traversal rejected");
        isNull(StarterProjectRequest.create("valid", "unknown-template"), "unknown project template rejected");
    }

    private static void testTermuxHomeDocumentPolicy() {
        String home = TermuxHomeDocument.HOME_PATH;
        equal("HOME root accepted for destination", home, TermuxHomeDocument.validateHomeDocumentId(home));
        equal("nested document path accepted", home + "/projects/a folder/main.py",
            TermuxHomeDocument.validateHomeDocumentId(home + "/projects/a folder/main.py"));
        isNull(TermuxHomeDocument.validateHomeDocumentId("/data/data/com.termux/files/usr/bin/python"), "PREFIX path rejected");
        isNull(TermuxHomeDocument.validateHomeDocumentId(home + "/../usr/bin/python"), "parent traversal rejected");
        isNull(TermuxHomeDocument.validateHomeDocumentId(home + "/project/./main.py"), "dot segment rejected");
        isNull(TermuxHomeDocument.validateHomeDocumentId(home + "/project//main.py"), "empty path segment rejected");
        isNull(TermuxHomeDocument.validateHomeDocumentId(home + "/project/"), "trailing separator rejected");
        isNull(TermuxHomeDocument.validateHomeDocumentId(home + "-backup/main.py"), "lookalike HOME prefix rejected");
        isNull(TermuxHomeDocument.validateHomeDocumentId(home + "/bad\\\\name.py"), "backslash path rejected");
        equal("Python suffix maps to fixed Python interpreter", TermuxHomeDocument.Interpreter.PYTHON,
            TermuxHomeDocument.interpreterForFileName("main.py"));
        equal("JavaScript suffix maps to fixed Node interpreter", TermuxHomeDocument.Interpreter.NODE,
            TermuxHomeDocument.interpreterForFileName("index.js"));
        isNull(TermuxHomeDocument.interpreterForFileName("run.sh"), "shell script is not an allowed interpreter type");
        isNull(TermuxHomeDocument.interpreterForFileName("UPPER.PY"), "unrecognized script suffix rejected");
    }

    private static void testSelectedScriptRequests() {
        String hash = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
        String path = TermuxHomeDocument.HOME_PATH + "/projects/my app/main.py";
        equal("selected script path validated against Termux HOME", path,
            TermuxHomeDocument.validateScriptPath(path, "main.py"));
        isNull(TermuxHomeDocument.validateScriptPath(path, "other.py"), "display name must match selected path basename");
        isNull(TermuxHomeDocument.validateScriptPath(TermuxHomeDocument.HOME_PATH, "main.py"), "HOME directory cannot be run as a script");

        TermuxScriptRequest python = TermuxScriptRequest.create(path, "main.py", hash, 2048);
        notNull(python, "validated Python script request accepted");
        equal("fixed Python scenario", FixedScenarioRegistry.SCRIPT_RUN_PYTHON_ID, python.scenarioId());
        equal("script summary does not expose its path", "Run Python script: main.py (2048 bytes, SHA-256 0123456789ab…)", python.summary());
        FixedTermuxCommand pythonCommand = FixedTermuxCommand.selectedScript(python);
        equal("fixed Python executable", "/data/data/com.termux/files/usr/bin/python", pythonCommand.executable());
        arrayEquals("path is one direct argv item, including spaces", new String[] { path }, pythonCommand.arguments());
        String[] exposed = pythonCommand.arguments();
        exposed[0] = "caller-command";
        arrayEquals("script argv is defensively copied", new String[] { path }, pythonCommand.arguments());

        String nodePath = TermuxHomeDocument.HOME_PATH + "/index.js";
        TermuxScriptRequest node = TermuxScriptRequest.create(nodePath, "index.js", hash, 0);
        notNull(node, "validated Node script request accepted");
        equal("fixed Node scenario", FixedScenarioRegistry.SCRIPT_RUN_NODE_ID, node.scenarioId());
        FixedTermuxCommand nodeCommand = FixedTermuxCommand.selectedScript(node);
        equal("fixed Node executable", "/data/data/com.termux/files/usr/bin/node", nodeCommand.executable());
        arrayEquals("Node path is the only argument", new String[] { nodePath }, nodeCommand.arguments());

        isNull(TermuxScriptRequest.create(path, "main.py", "not-a-sha", 1), "invalid content digest rejected");
        isNull(TermuxScriptRequest.create(path, "main.py", hash, TermuxScriptRequest.MAX_SCRIPT_BYTES + 1), "oversized script rejected");
        isNull(TermuxScriptRequest.create(TermuxHomeDocument.HOME_PATH + "/../outside.py", "outside.py", hash, 1), "out-of-home path rejected");
        isNull(TermuxScriptRequest.create(path, "main.sh", hash, 1), "shell scripts rejected");
        isNull(FixedTermuxCommand.selectedScript(null), "null selected script rejected");
    }

    private static void equal(String message, Object expected, Object actual) {
        assertions++;
        if (expected == null ? actual != null : !expected.equals(actual)) {
            throw new AssertionError(message + ": expected " + expected + ", got " + actual);
        }
    }

    private static void arrayEquals(String message, String[] expected, String[] actual) {
        assertions++;
        if (!Arrays.equals(expected, actual)) {
            throw new AssertionError(message + ": expected " + Arrays.toString(expected) + ", got " + Arrays.toString(actual));
        }
    }

    private static void notNull(Object value, String message) {
        assertions++;
        if (value == null) throw new AssertionError(message);
    }

    private static void isNull(Object value, String message) {
        assertions++;
        if (value != null) throw new AssertionError(message);
    }
}
