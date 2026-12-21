package com.pavliksvr34.cyberstudio.companion;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Lightweight repository implementation for local tests; production wiring uses private preferences. */
public final class InMemoryTaskRepository implements TaskRepository {

    private final Map<String, TaskRecord> records = new LinkedHashMap<>();
    private String latestTaskId;

    @Override
    public synchronized TaskRecord get(String taskId) {
        return taskId == null ? null : records.get(taskId);
    }

    @Override
    public synchronized TaskRecord getLatest() {
        return latestTaskId == null ? null : records.get(latestTaskId);
    }

    @Override
    public synchronized List<TaskRecord> listRecent(int limit) {
        List<TaskRecord> result = new ArrayList<>(records.values());
        result.sort(Comparator
            .comparingLong((TaskRecord value) -> value.createdAtMillis).reversed()
            .thenComparing(Comparator.comparingLong((TaskRecord value) -> value.updatedAtMillis).reversed()));
        int safeLimit = Math.max(0, Math.min(limit, result.size()));
        return new ArrayList<>(result.subList(0, safeLimit));
    }

    @Override
    public synchronized boolean clearAll() {
        records.clear();
        latestTaskId = null;
        return true;
    }

    @Override
    public synchronized void save(TaskRecord record) {
        if (record == null || record.taskId == null || record.taskId.trim().isEmpty()) {
            throw new IllegalArgumentException("record and taskId are required");
        }
        records.put(record.taskId, record);
        TaskRecord currentLatest = getLatest();
        if (currentLatest == null || record.createdAtMillis >= currentLatest.createdAtMillis) {
            latestTaskId = record.taskId;
        }
    }
}
