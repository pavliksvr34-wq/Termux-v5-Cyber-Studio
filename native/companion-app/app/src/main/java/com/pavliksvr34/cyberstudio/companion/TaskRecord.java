package com.pavliksvr34.cyberstudio.companion;

import org.json.JSONException;
import org.json.JSONObject;

/** Minimal local result for a fixed Termux scenario; command text and arbitrary arguments are never stored. */
public final class TaskRecord {

    public static final String PENDING = "PENDING";
    public static final String SUCCEEDED = "SUCCEEDED";
    public static final String COMMAND_FAILED = "COMMAND_FAILED";
    public static final String TERMUX_ERROR = "TERMUX_ERROR";
    public static final String INVALID_RESULT = "INVALID_RESULT";
    public static final String FILE_OPERATION_FAILED = "FILE_OPERATION_FAILED";
    public static final String FILE_OPERATION_PARTIAL = "FILE_OPERATION_PARTIAL";
    public static final String DISPATCH_FAILED = "DISPATCH_FAILED";
    public static final int MAX_OUTPUT_CHARS = TaskResultParser.MAX_OUTPUT_CHARS;

    public final String taskId;
    public final String scenarioId;
    public final String actionSummary;
    public final String status;
    public final long createdAtMillis;
    public final long updatedAtMillis;
    public final String stdout;
    public final String stderr;
    public final Integer exitCode;
    public final int termuxErrorCode;
    public final String termuxErrorMessage;
    public final int stdoutOriginalLength;
    public final int stderrOriginalLength;

    private TaskRecord(
        String taskId,
        String scenarioId,
        String actionSummary,
        String status,
        long createdAtMillis,
        long updatedAtMillis,
        String stdout,
        String stderr,
        Integer exitCode,
        int termuxErrorCode,
        String termuxErrorMessage,
        int stdoutOriginalLength,
        int stderrOriginalLength
    ) {
        this.taskId = taskId;
        this.scenarioId = scenarioId;
        this.actionSummary = limitSummary(actionSummary);
        this.status = status;
        this.createdAtMillis = createdAtMillis;
        this.updatedAtMillis = updatedAtMillis;
        this.stdout = limit(stdout);
        this.stderr = limit(stderr);
        this.exitCode = exitCode;
        this.termuxErrorCode = termuxErrorCode;
        this.termuxErrorMessage = limit(termuxErrorMessage);
        this.stdoutOriginalLength = Math.max(0, stdoutOriginalLength);
        this.stderrOriginalLength = Math.max(0, stderrOriginalLength);
    }

    public static TaskRecord pending(String taskId, String scenarioId) {
        return pending(taskId, scenarioId, "");
    }

    public static TaskRecord pending(String taskId, String scenarioId, String actionSummary) {
        long now = System.currentTimeMillis();
        return new TaskRecord(taskId, scenarioId, actionSummary, PENDING, now, now, "", "", null, 0, "", 0, 0);
    }

    public TaskRecord dispatchFailed(String message) {
        return new TaskRecord(
            taskId, scenarioId, actionSummary, DISPATCH_FAILED, createdAtMillis, System.currentTimeMillis(),
            "", "", null, 0, message, 0, 0
        );
    }

    public TaskRecord complete(
        String resultStatus,
        String resultStdout,
        String resultStderr,
        Integer resultExitCode,
        int resultTermuxErrorCode,
        String resultTermuxErrorMessage,
        int resultStdoutOriginalLength,
        int resultStderrOriginalLength
    ) {
        return new TaskRecord(
            taskId, scenarioId, actionSummary, resultStatus, createdAtMillis, System.currentTimeMillis(),
            resultStdout, resultStderr, resultExitCode, resultTermuxErrorCode,
            resultTermuxErrorMessage, resultStdoutOriginalLength, resultStderrOriginalLength
        );
    }

    public boolean isTruncated() {
        return stdoutOriginalLength > stdout.length() || stderrOriginalLength > stderr.length();
    }

    public String toJson() {
        JSONObject json = new JSONObject();
        try {
            json.put("taskId", taskId);
            json.put("scenarioId", scenarioId);
            json.put("actionSummary", actionSummary);
            json.put("status", status);
            json.put("createdAtMillis", createdAtMillis);
            json.put("updatedAtMillis", updatedAtMillis);
            json.put("stdout", stdout);
            json.put("stderr", stderr);
            json.put("exitCode", exitCode == null ? JSONObject.NULL : exitCode);
            json.put("hasExitCode", exitCode != null);
            json.put("termuxErrorCode", termuxErrorCode);
            json.put("termuxErrorMessage", termuxErrorMessage);
            json.put("stdoutOriginalLength", stdoutOriginalLength);
            json.put("stderrOriginalLength", stderrOriginalLength);
            json.put("truncated", isTruncated());
        } catch (JSONException ignored) {
            return "{}";
        }
        return json.toString();
    }

    public static TaskRecord fromJson(String encoded) {
        if (encoded == null || encoded.length() > 20000) return null;
        try {
            JSONObject json = new JSONObject(encoded);
            String taskId = json.optString("taskId", "");
            String scenarioId = json.optString("scenarioId", "");
            String status = json.optString("status", "");
            if (taskId.isEmpty() || scenarioId.isEmpty() || status.isEmpty()) return null;

            Object exitValue = json.opt("exitCode");
            Integer exitCode = exitValue == null || exitValue == JSONObject.NULL
                ? null : json.optInt("exitCode");
            return new TaskRecord(
                taskId,
                scenarioId,
                json.optString("actionSummary", ""),
                status,
                Math.max(0, json.optLong("createdAtMillis", 0)),
                Math.max(0, json.optLong("updatedAtMillis", 0)),
                json.optString("stdout", ""),
                json.optString("stderr", ""),
                exitCode,
                json.optInt("termuxErrorCode", 0),
                json.optString("termuxErrorMessage", ""),
                json.optInt("stdoutOriginalLength", 0),
                json.optInt("stderrOriginalLength", 0)
            );
        } catch (JSONException | RuntimeException ignored) {
            return null;
        }
    }

    private static String limit(String value) {
        if (value == null) return "";
        return value.length() <= MAX_OUTPUT_CHARS ? value : value.substring(0, MAX_OUTPUT_CHARS);
    }

    private static String limitSummary(String value) {
        if (value == null || value.isEmpty()) return "";
        StringBuilder clean = new StringBuilder(Math.min(640, value.length()));
        for (int i = 0; i < value.length() && clean.length() < 640; i++) {
            char character = value.charAt(i);
            clean.append(character < 0x20 || character == 0x7f ? ' ' : character);
        }
        return clean.toString();
    }
}
