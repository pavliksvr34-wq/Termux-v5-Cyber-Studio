package com.pavliksvr34.cyberstudio.companion;

/** Minimal local task metadata. It stores no executable, arguments, or command output. */
public final class TaskRecord {

    public final String id;
    public final String scenarioId;
    public final String status;

    public TaskRecord(String id, String scenarioId, String status) {
        this.id = id;
        this.scenarioId = scenarioId;
        this.status = status;
    }
}
