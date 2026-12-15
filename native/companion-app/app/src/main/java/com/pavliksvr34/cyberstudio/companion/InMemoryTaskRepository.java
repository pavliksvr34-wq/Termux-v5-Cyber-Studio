package com.pavliksvr34.cyberstudio.companion;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Ephemeral repository scaffold; nothing is persisted and no task is dispatched. */
public final class InMemoryTaskRepository implements TaskRepository {

    private final Map<String, TaskRecord> records = new LinkedHashMap<>();

    @Override
    public synchronized List<TaskRecord> list() {
        return Collections.unmodifiableList(new ArrayList<>(records.values()));
    }

    @Override
    public synchronized void save(TaskRecord record) {
        if (record == null || record.id == null || record.id.trim().isEmpty()) {
            throw new IllegalArgumentException("record and id are required");
        }
        records.put(record.id, record);
    }
}
