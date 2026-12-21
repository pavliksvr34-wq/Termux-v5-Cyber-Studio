package com.pavliksvr34.cyberstudio.companion;

/** Pure-Java parser for fixed RUN_COMMAND probe, package-search, and package-metadata results. */
public final class TaskResultParser {

    public static final int MAX_OUTPUT_CHARS = 4096;
    public static final String EXPECTED_MARKER = "CYBER_STUDIO_RUN_COMMAND_OK";
    /** Termux ResultData uses Android Activity.RESULT_OK (-1) when its internal execution succeeded. */
    public static final int TERMUX_RESULT_OK = -1;

    public enum Status {
        SUCCEEDED,
        COMMAND_FAILED,
        TERMUX_ERROR,
        INVALID_RESULT
    }

    public static final class Result {
        public final Status status;
        public final String stdout;
        public final String stderr;
        public final Integer exitCode;
        public final int termuxErrorCode;
        public final String termuxErrorMessage;
        public final int stdoutOriginalLength;
        public final int stderrOriginalLength;

        private Result(
            Status status,
            String stdout,
            String stderr,
            Integer exitCode,
            int termuxErrorCode,
            String termuxErrorMessage,
            int stdoutOriginalLength,
            int stderrOriginalLength
        ) {
            this.status = status;
            this.stdout = stdout;
            this.stderr = stderr;
            this.exitCode = exitCode;
            this.termuxErrorCode = termuxErrorCode;
            this.termuxErrorMessage = termuxErrorMessage;
            this.stdoutOriginalLength = stdoutOriginalLength;
            this.stderrOriginalLength = stderrOriginalLength;
        }

        public boolean isTruncated() {
            return stdoutOriginalLength > stdout.length() || stderrOriginalLength > stderr.length();
        }
    }

    private TaskResultParser() {
    }

    public static Result parse(
        String stdout,
        String stderr,
        boolean hasExitCode,
        int exitCode,
        int termuxErrorCode,
        String termuxErrorMessage,
        String stdoutOriginalLength,
        String stderrOriginalLength
    ) {
        return parse(
            FixedScenarioRegistry.CONNECTION_CHECK_ID,
            stdout,
            stderr,
            hasExitCode,
            exitCode,
            termuxErrorCode,
            termuxErrorMessage,
            stdoutOriginalLength,
            stderrOriginalLength
        );
    }

    public static Result parse(
        String scenarioId,
        String stdout,
        String stderr,
        boolean hasExitCode,
        int exitCode,
        int termuxErrorCode,
        String termuxErrorMessage,
        String stdoutOriginalLength,
        String stderrOriginalLength
    ) {
        String boundedStdout = limit(stdout);
        String boundedStderr = limit(stderr);
        String boundedErrorMessage = limit(termuxErrorMessage);
        Integer parsedExitCode = hasExitCode ? exitCode : null;
        int parsedStdoutLength = parseLength(stdoutOriginalLength, boundedStdout.length());
        int parsedStderrLength = parseLength(stderrOriginalLength, boundedStderr.length());

        final Status status;
        if (termuxErrorCode != TERMUX_RESULT_OK || !boundedErrorMessage.isEmpty()) {
            status = Status.TERMUX_ERROR;
        } else if (parsedExitCode == null) {
            status = Status.INVALID_RESULT;
        } else if (parsedExitCode != 0) {
            status = Status.COMMAND_FAILED;
        } else if (hasExpectedSuccessOutput(scenarioId, stdout)) {
            status = Status.SUCCEEDED;
        } else {
            status = Status.INVALID_RESULT;
        }

        return new Result(
            status,
            boundedStdout,
            boundedStderr,
            parsedExitCode,
            termuxErrorCode,
            boundedErrorMessage,
            parsedStdoutLength,
            parsedStderrLength
        );
    }

    private static boolean hasExpectedSuccessOutput(String scenarioId, String value) {
        if (FixedScenarioRegistry.CONNECTION_CHECK_ID.equals(scenarioId)) {
            return hasExpectedConnectionOutput(value);
        }
        // APT's read-only search/show actions can legitimately return empty output for absent records.
        return FixedScenarioRegistry.PACKAGE_SEARCH_ID.equals(scenarioId)
            || FixedScenarioRegistry.PACKAGE_DETAILS_ID.equals(scenarioId)
            || FixedScenarioRegistry.PACKAGE_INDEX_REFRESH_ID.equals(scenarioId)
            || FixedScenarioRegistry.PACKAGE_INSTALL_ID.equals(scenarioId)
            || FixedScenarioRegistry.PACKAGE_UPGRADE_ID.equals(scenarioId)
            || FixedScenarioRegistry.PACKAGE_REMOVE_ID.equals(scenarioId)
            || FixedScenarioRegistry.SCRIPT_RUN_PYTHON_ID.equals(scenarioId)
            || FixedScenarioRegistry.SCRIPT_RUN_NODE_ID.equals(scenarioId);
    }

    private static boolean hasExpectedConnectionOutput(String value) {
        if (value == null) return false;
        String normalized = value.replace("\r\n", "\n").replace('\r', '\n');
        if (EXPECTED_MARKER.equals(normalized) || (EXPECTED_MARKER + "\n").equals(normalized)) {
            return true;
        }

        // Some Termux callback/display variants append this exact completion footer to app-shell stdout.
        // Accept only that known footer (optionally preceded by one blank line), never arbitrary extra output.
        String completionFooter = "[Process completed - press Enter]";
        String withFooter = EXPECTED_MARKER + "\n" + completionFooter;
        String withBlankLineAndFooter = EXPECTED_MARKER + "\n\n" + completionFooter;
        return withFooter.equals(normalized)
            || (withFooter + "\n").equals(normalized)
            || withBlankLineAndFooter.equals(normalized)
            || (withBlankLineAndFooter + "\n").equals(normalized);
    }

    private static String limit(String value) {
        if (value == null) return "";
        return value.length() <= MAX_OUTPUT_CHARS ? value : value.substring(0, MAX_OUTPUT_CHARS);
    }

    private static int parseLength(String value, int fallback) {
        if (value == null || value.isEmpty()) return fallback;
        try {
            return Math.max(fallback, Integer.parseInt(value));
        } catch (NumberFormatException ignored) {
            return fallback;
        }
    }
}
