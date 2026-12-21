package com.pavliksvr34.cyberstudio.companion;

/** Standalone checks for the fixed RUN_COMMAND result parser; requires only a JDK. */
public final class TaskResultParserSmokeTest {

    private static int assertions;

    private TaskResultParserSmokeTest() {
    }

    public static void main(String[] args) {
        String markerLine = TaskResultParser.EXPECTED_MARKER + "\n";

        expectStatus("Termux RESULT_OK (-1) plus fixed marker and exit zero succeeds", TaskResultParser.Status.SUCCEEDED,
            parse(markerLine, "", true, 0, TaskResultParser.TERMUX_RESULT_OK, null, null, null));
        expectStatus("fixed marker without final newline succeeds", TaskResultParser.Status.SUCCEEDED,
            parse(TaskResultParser.EXPECTED_MARKER, "", true, 0, TaskResultParser.TERMUX_RESULT_OK, null, null, null));
        expectStatus("Termux completion footer observed on device is accepted", TaskResultParser.Status.SUCCEEDED,
            parse(markerLine + "[Process completed - press Enter]\n", "", true, 0, TaskResultParser.TERMUX_RESULT_OK, null, null, null));
        expectStatus("Termux completion footer with a blank separator is accepted", TaskResultParser.Status.SUCCEEDED,
            parse(markerLine + "\n[Process completed - press Enter]\n", "", true, 0, TaskResultParser.TERMUX_RESULT_OK, null, null, null));
        expectStatus("CRLF marker line ending is normalized", TaskResultParser.Status.SUCCEEDED,
            parse(TaskResultParser.EXPECTED_MARKER + "\r\n", "", true, 0, TaskResultParser.TERMUX_RESULT_OK, null, null, null));
        expectStatus("leading whitespace is invalid", TaskResultParser.Status.INVALID_RESULT,
            parse(" " + markerLine, "", true, 0, TaskResultParser.TERMUX_RESULT_OK, null, null, null));
        expectStatus("trailing whitespace is invalid", TaskResultParser.Status.INVALID_RESULT,
            parse(markerLine + " ", "", true, 0, TaskResultParser.TERMUX_RESULT_OK, null, null, null));
        expectStatus("wrong marker is invalid", TaskResultParser.Status.INVALID_RESULT,
            parse("NOT_THE_MARKER\n", "", true, 0, TaskResultParser.TERMUX_RESULT_OK, null, null, null));
        expectStatus("extra stdout is invalid", TaskResultParser.Status.INVALID_RESULT,
            parse(markerLine + "extra", "", true, 0, TaskResultParser.TERMUX_RESULT_OK, null, null, null));
        expectStatus("missing exit code is invalid", TaskResultParser.Status.INVALID_RESULT,
            parse(markerLine, "", false, 0, TaskResultParser.TERMUX_RESULT_OK, null, null, null));
        expectStatus("non-zero exit is a command failure", TaskResultParser.Status.COMMAND_FAILED,
            parse("", "printf failed", true, 127, TaskResultParser.TERMUX_RESULT_OK, null, null, null));
        expectStatus("Termux error code takes precedence", TaskResultParser.Status.TERMUX_ERROR,
            parse(markerLine, "", true, 0, 23, "External-app policy denied the request", null, null));
        expectStatus("Termux error message takes precedence", TaskResultParser.Status.TERMUX_ERROR,
            parse(markerLine, "", true, 0, TaskResultParser.TERMUX_RESULT_OK, "Service reported an error", null, null));
        expectStatus("Termux RESULT_CANCELED code zero is not treated as success", TaskResultParser.Status.TERMUX_ERROR,
            parse(markerLine, "", true, 0, 0, null, null, null));

        TaskResultParser.Result packageSearchOutput = parseForScenario(
            FixedScenarioRegistry.PACKAGE_SEARCH_ID,
            "python-requests - HTTP library\n",
            "",
            true,
            0,
            TaskResultParser.TERMUX_RESULT_OK,
            null,
            null,
            null
        );
        expectStatus("package-search output succeeds with exit zero", TaskResultParser.Status.SUCCEEDED, packageSearchOutput);
        equal("package-search output is preserved exactly", "python-requests - HTTP library\n", packageSearchOutput.stdout);
        expectStatus("empty package-search output is a valid no-match result", TaskResultParser.Status.SUCCEEDED,
            parseForScenario(FixedScenarioRegistry.PACKAGE_SEARCH_ID, "", "", true, 0, TaskResultParser.TERMUX_RESULT_OK, null, null, null));
        expectStatus("package-search output without exit code is invalid", TaskResultParser.Status.INVALID_RESULT,
            parseForScenario(FixedScenarioRegistry.PACKAGE_SEARCH_ID, "python-requests - HTTP library\n", "", false, 0, TaskResultParser.TERMUX_RESULT_OK, null, null, null));
        expectStatus("package-search non-zero exit is a command failure", TaskResultParser.Status.COMMAND_FAILED,
            parseForScenario(FixedScenarioRegistry.PACKAGE_SEARCH_ID, "", "apt-cache failed", true, 100, TaskResultParser.TERMUX_RESULT_OK, null, null, null));

        String packageMetadataOutput = "Package: python\nVersion: 3.12.0\nDescription: Python language\n";
        TaskResultParser.Result packageMetadata = parseForScenario(
            FixedScenarioRegistry.PACKAGE_DETAILS_ID,
            packageMetadataOutput,
            "",
            true,
            0,
            TaskResultParser.TERMUX_RESULT_OK,
            null,
            null,
            null
        );
        expectStatus("package metadata succeeds with exit zero", TaskResultParser.Status.SUCCEEDED, packageMetadata);
        equal("package metadata output is preserved exactly", packageMetadataOutput, packageMetadata.stdout);
        expectStatus("empty package metadata is a valid absent-package result", TaskResultParser.Status.SUCCEEDED,
            parseForScenario(FixedScenarioRegistry.PACKAGE_DETAILS_ID, "", "", true, 0, TaskResultParser.TERMUX_RESULT_OK, null, null, null));
        expectStatus("package metadata without exit code is invalid", TaskResultParser.Status.INVALID_RESULT,
            parseForScenario(FixedScenarioRegistry.PACKAGE_DETAILS_ID, "Package: python\n", "", false, 0, TaskResultParser.TERMUX_RESULT_OK, null, null, null));
        expectStatus("package metadata non-zero exit is a command failure", TaskResultParser.Status.COMMAND_FAILED,
            parseForScenario(FixedScenarioRegistry.PACKAGE_DETAILS_ID, "", "apt-cache show failed", true, 100, TaskResultParser.TERMUX_RESULT_OK, null, null, null));
        expectStatus("package-index refresh may succeed with empty stdout", TaskResultParser.Status.SUCCEEDED,
            parseForScenario(FixedScenarioRegistry.PACKAGE_INDEX_REFRESH_ID, "", "", true, 0, TaskResultParser.TERMUX_RESULT_OK, null, null, null));
        expectStatus("package install may succeed with exit zero", TaskResultParser.Status.SUCCEEDED,
            parseForScenario(FixedScenarioRegistry.PACKAGE_INSTALL_ID, "installed", "", true, 0, TaskResultParser.TERMUX_RESULT_OK, null, null, null));
        expectStatus("package upgrade non-zero exit remains a failure", TaskResultParser.Status.COMMAND_FAILED,
            parseForScenario(FixedScenarioRegistry.PACKAGE_UPGRADE_ID, "", "apt-get upgrade failed", true, 100, TaskResultParser.TERMUX_RESULT_OK, null, null, null));
        expectStatus("package removal Termux error remains distinct", TaskResultParser.Status.TERMUX_ERROR,
            parseForScenario(FixedScenarioRegistry.PACKAGE_REMOVE_ID, "", "", true, 0, 2, "policy error", null, null));
        expectStatus("Python script may succeed with no stdout", TaskResultParser.Status.SUCCEEDED,
            parseForScenario(FixedScenarioRegistry.SCRIPT_RUN_PYTHON_ID, "", "", true, 0, TaskResultParser.TERMUX_RESULT_OK, null, null, null));
        expectStatus("Node script non-zero exit remains a command failure", TaskResultParser.Status.COMMAND_FAILED,
            parseForScenario(FixedScenarioRegistry.SCRIPT_RUN_NODE_ID, "", "script failed", true, 1, TaskResultParser.TERMUX_RESULT_OK, null, null, null));
        expectStatus("unknown scenario cannot succeed from arbitrary output", TaskResultParser.Status.INVALID_RESULT,
            parseForScenario("unknown", "anything\n", "", true, 0, TaskResultParser.TERMUX_RESULT_OK, null, null, null));

        String paddedMarker = TaskResultParser.EXPECTED_MARKER
            + repeated(' ', TaskResultParser.MAX_OUTPUT_CHARS) + "unexpected";
        expectStatus("oversized output cannot validate using only its truncated prefix", TaskResultParser.Status.INVALID_RESULT,
            parse(paddedMarker, "", true, 0, TaskResultParser.TERMUX_RESULT_OK, null, Integer.toString(paddedMarker.length()), null));

        String longOutput = repeated('x', TaskResultParser.MAX_OUTPUT_CHARS + 17);
        TaskResultParser.Result truncated = parse(longOutput, longOutput, true, 1, TaskResultParser.TERMUX_RESULT_OK, null,
            Integer.toString(longOutput.length()), Integer.toString(longOutput.length()));
        equal("stdout is bounded", TaskResultParser.MAX_OUTPUT_CHARS, truncated.stdout.length());
        equal("stderr is bounded", TaskResultParser.MAX_OUTPUT_CHARS, truncated.stderr.length());
        equal("stdout original length is retained", longOutput.length(), truncated.stdoutOriginalLength);
        equal("stderr original length is retained", longOutput.length(), truncated.stderrOriginalLength);
        check("truncation is reported", truncated.isTruncated());

        TaskResultParser.Result malformedLength = parse("abc", "", true, 1, TaskResultParser.TERMUX_RESULT_OK, null,
            "not-a-number", "-4");
        equal("invalid original length falls back to returned length", 3, malformedLength.stdoutOriginalLength);
        equal("negative original length falls back to returned length", 0, malformedLength.stderrOriginalLength);
        check("malformed lengths do not invent truncation", !malformedLength.isTruncated());

        String longError = repeated('e', TaskResultParser.MAX_OUTPUT_CHARS + 5);
        TaskResultParser.Result boundedError = parse("", "", true, 0, 1, longError, null, null);
        equal("error text is bounded", TaskResultParser.MAX_OUTPUT_CHARS, boundedError.termuxErrorMessage.length());
        equal("error text keeps its Termux classification", TaskResultParser.Status.TERMUX_ERROR, boundedError.status);

        TaskResultParser.Result nullFields = parse(null, null, false, 0, TaskResultParser.TERMUX_RESULT_OK, null, null, null);
        equal("null stdout becomes empty", "", nullFields.stdout);
        equal("null stderr becomes empty", "", nullFields.stderr);
        equal("null error message becomes empty", "", nullFields.termuxErrorMessage);

        System.out.println("PASS: " + assertions + " fixed RUN_COMMAND result-parser assertions");
    }

    private static TaskResultParser.Result parseForScenario(
        String scenarioId,
        String stdout,
        String stderr,
        boolean hasExitCode,
        int exitCode,
        int errorCode,
        String errorMessage,
        String stdoutOriginalLength,
        String stderrOriginalLength
    ) {
        return TaskResultParser.parse(
            scenarioId,
            stdout,
            stderr,
            hasExitCode,
            exitCode,
            errorCode,
            errorMessage,
            stdoutOriginalLength,
            stderrOriginalLength
        );
    }

    private static TaskResultParser.Result parse(
        String stdout,
        String stderr,
        boolean hasExitCode,
        int exitCode,
        int errorCode,
        String errorMessage,
        String stdoutOriginalLength,
        String stderrOriginalLength
    ) {
        return TaskResultParser.parse(
            stdout,
            stderr,
            hasExitCode,
            exitCode,
            errorCode,
            errorMessage,
            stdoutOriginalLength,
            stderrOriginalLength
        );
    }

    private static String repeated(char character, int count) {
        StringBuilder value = new StringBuilder(count);
        for (int i = 0; i < count; i++) value.append(character);
        return value.toString();
    }

    private static void expectStatus(String label, TaskResultParser.Status expected, TaskResultParser.Result result) {
        equal(label, expected, result.status);
    }

    private static void equal(String label, Object expected, Object actual) {
        assertions++;
        if (expected == null ? actual != null : !expected.equals(actual)) {
            throw new AssertionError(label + ": expected <" + expected + "> but was <" + actual + ">");
        }
    }

    private static void equal(String label, int expected, int actual) {
        assertions++;
        if (expected != actual) throw new AssertionError(label + ": expected <" + expected + "> but was <" + actual + ">");
    }

    private static void check(String label, boolean condition) {
        assertions++;
        if (!condition) throw new AssertionError(label);
    }
}
