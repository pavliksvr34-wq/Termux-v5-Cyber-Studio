package com.pavliksvr34.cyberstudio.companion;

import android.content.Context;
import android.content.SharedPreferences;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;

/** Stores a bounded set of small task results in this app's private preferences. */
public final class SharedPreferencesTaskRepository implements TaskRepository {

    private static final String PREFERENCES_NAME = "cyberstudio_termux_tasks";
    private static final String LATEST_TASK_ID = "latest_task_id";
    private static final String TASK_PREFIX = "task:";
    private static final int MAX_RECORDS = 12;
    private static final Object LOCK = new Object();

    private final SharedPreferences preferences;

    public SharedPreferencesTaskRepository(Context context) {
        preferences = context.getApplicationContext().getSharedPreferences(
            PREFERENCES_NAME,
            Context.MODE_PRIVATE
        );
    }

    @Override
    public TaskRecord get(String taskId) {
        synchronized (LOCK) {
            if (!isValidTaskId(taskId)) return null;
            return TaskRecord.fromJson(preferences.getString(TASK_PREFIX + taskId, null));
        }
    }

    @Override
    public TaskRecord getLatest() {
        synchronized (LOCK) {
            String taskId = preferences.getString(LATEST_TASK_ID, null);
            if (!isValidTaskId(taskId)) return null;
            return TaskRecord.fromJson(preferences.getString(TASK_PREFIX + taskId, null));
        }
    }

    @Override
    public List<TaskRecord> listRecent(int limit) {
        synchronized (LOCK) {
            int safeLimit = Math.min(MAX_RECORDS, Math.max(0, limit));
            if (safeLimit == 0) return Collections.emptyList();

            List<TaskRecord> records = new ArrayList<>();
            for (Map.Entry<String, ?> entry : preferences.getAll().entrySet()) {
                if (!entry.getKey().startsWith(TASK_PREFIX) || !(entry.getValue() instanceof String)) continue;
                TaskRecord record = TaskRecord.fromJson((String) entry.getValue());
                if (record != null && isValidTaskId(record.taskId)) records.add(record);
            }
            records.sort((left, right) -> {
                int byCreated = Long.compare(right.createdAtMillis, left.createdAtMillis);
                return byCreated != 0 ? byCreated : Long.compare(right.updatedAtMillis, left.updatedAtMillis);
            });
            if (records.size() <= safeLimit) return records;
            return new ArrayList<>(records.subList(0, safeLimit));
        }
    }

    @Override
    public void save(TaskRecord record) {
        if (record == null || !isValidTaskId(record.taskId) || record.scenarioId == null) return;

        synchronized (LOCK) {
            SharedPreferences.Editor editor = preferences.edit();
            editor.putString(TASK_PREFIX + record.taskId, record.toJson());

            List<TaskRecord> records = listRecordsWith(record);
            records.sort((left, right) -> {
                int byCreated = Long.compare(left.createdAtMillis, right.createdAtMillis);
                return byCreated != 0 ? byCreated : Long.compare(left.updatedAtMillis, right.updatedAtMillis);
            });
            int excess = Math.max(0, records.size() - MAX_RECORDS);
            for (int i = 0; i < excess; i++) {
                editor.remove(TASK_PREFIX + records.get(i).taskId);
            }

            if (records.size() > excess) {
                editor.putString(LATEST_TASK_ID, records.get(records.size() - 1).taskId);
            } else {
                editor.remove(LATEST_TASK_ID);
            }
            // The repository contains only small app-private task results, never Termux-owned files.
            editor.commit();
        }
    }

    @Override
    public boolean clearAll() {
        synchronized (LOCK) {
            SharedPreferences.Editor editor = preferences.edit().remove(LATEST_TASK_ID);
            for (String key : preferences.getAll().keySet()) {
                if (key.startsWith(TASK_PREFIX)) editor.remove(key);
            }
            // Remove only Cyber Studio task keys; preserve any future unrelated preferences.
            return editor.commit();
        }
    }

    private List<TaskRecord> listRecordsWith(TaskRecord pendingWrite) {
        List<TaskRecord> records = new ArrayList<>();
        for (Map.Entry<String, ?> entry : preferences.getAll().entrySet()) {
            if (!entry.getKey().startsWith(TASK_PREFIX) || !(entry.getValue() instanceof String)) continue;
            TaskRecord record = TaskRecord.fromJson((String) entry.getValue());
            if (record != null && !record.taskId.equals(pendingWrite.taskId)) records.add(record);
        }
        records.add(pendingWrite);
        return records;
    }

    private static boolean isValidTaskId(String value) {
        return value != null && value.matches("[0-9a-fA-F-]{36}");
    }
}
