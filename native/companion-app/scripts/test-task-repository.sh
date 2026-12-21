#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
MODULE_DIR="$(cd -- "$SCRIPT_DIR/.." && pwd)"
TEMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TEMP_DIR"' EXIT
STUB_DIR="$TEMP_DIR/stubs"
mkdir -p \
  "$STUB_DIR/android/content" \
  "$STUB_DIR/com/pavliksvr34/cyberstudio/companion"

cat > "$STUB_DIR/android/content/SharedPreferences.java" <<'JAVA'
package android.content;

import java.util.Map;

public interface SharedPreferences {
    Map<String, ?> getAll();
    String getString(String key, String defaultValue);
    Editor edit();

    interface Editor {
        Editor putString(String key, String value);
        Editor remove(String key);
        boolean commit();
    }
}
JAVA

cat > "$STUB_DIR/android/content/Context.java" <<'JAVA'
package android.content;

public abstract class Context {
    public static final int MODE_PRIVATE = 0;
    public abstract Context getApplicationContext();
    public abstract SharedPreferences getSharedPreferences(String name, int mode);
}
JAVA

# The repository treats TaskRecord as an opaque serialized record. This test double keeps the
# harness JDK-only while exercising the production retention, ordering, lookup, and clear logic.
cat > "$STUB_DIR/com/pavliksvr34/cyberstudio/companion/TaskRecord.java" <<'JAVA'
package com.pavliksvr34.cyberstudio.companion;

public final class TaskRecord {
    public static final String PENDING = "PENDING";
    public final String taskId;
    public final String scenarioId;
    public final String status;
    public final long createdAtMillis;
    public final long updatedAtMillis;

    public TaskRecord(String taskId, String scenarioId, String status, long createdAtMillis, long updatedAtMillis) {
        this.taskId = taskId;
        this.scenarioId = scenarioId;
        this.status = status;
        this.createdAtMillis = createdAtMillis;
        this.updatedAtMillis = updatedAtMillis;
    }

    public String toJson() {
        return taskId + "|" + scenarioId + "|" + status + "|" + createdAtMillis + "|" + updatedAtMillis;
    }

    public static TaskRecord fromJson(String encoded) {
        if (encoded == null) return null;
        String[] fields = encoded.split("\\|", -1);
        if (fields.length != 5) return null;
        try {
            return new TaskRecord(fields[0], fields[1], fields[2], Long.parseLong(fields[3]), Long.parseLong(fields[4]));
        } catch (RuntimeException ignored) {
            return null;
        }
    }
}
JAVA

cat > "$STUB_DIR/com/pavliksvr34/cyberstudio/companion/TaskRepositorySmokeTest.java" <<'JAVA'
package com.pavliksvr34.cyberstudio.companion;

import android.content.Context;
import android.content.SharedPreferences;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public final class TaskRepositorySmokeTest {
    private static int assertions;

    public static void main(String[] args) {
        testSharedPreferencesRepository();
        testInMemoryRepository();
        System.out.println("PASS: " + assertions + " task-repository assertions (lookup, ordering, retention, update, clear, and preference isolation)");
    }

    private static void testSharedPreferencesRepository() {
        TestContext context = new TestContext();
        SharedPreferencesTaskRepository repository = new SharedPreferencesTaskRepository(context);
        for (int index = 1; index <= 14; index++) repository.save(record(index, index * 100L, index * 100L, "SUCCEEDED"));

        check(repository.get(uuid(7)).taskId.equals(uuid(7)), "get should find a saved task");
        check(repository.get("not-a-uuid") == null, "get should reject malformed identifiers");
        check(repository.getLatest().taskId.equals(uuid(14)), "latest should point at the newest task");
        check(repository.listRecent(0).isEmpty(), "zero limit should return no records");
        check(repository.listRecent(-2).isEmpty(), "negative limit should return no records");

        List<TaskRecord> recent = repository.listRecent(50);
        check(recent.size() == 12, "repository should retain at most twelve tasks");
        check(recent.get(0).taskId.equals(uuid(14)), "recent list should be newest first");
        check(recent.get(11).taskId.equals(uuid(3)), "oldest retained record should be third");
        check(repository.get(uuid(1)) == null && repository.get(uuid(2)) == null, "oldest excess records should be pruned");
        check(repository.listRecent(3).size() == 3, "caller limit should be applied");

        repository.save(record(14, 1400L, 1900L, "COMMAND_FAILED"));
        check(repository.getLatest().status.equals("COMMAND_FAILED"), "saving a task update should replace its stored result");
        check(repository.listRecent(50).size() == 12, "updating a task should not duplicate it");

        context.preferences.edit().putString("unrelated_setting", "keep-me").commit();
        check(repository.clearAll(), "clearAll should report a successful preference commit");
        check(repository.getLatest() == null, "clearAll should remove the latest pointer");
        check(repository.listRecent(50).isEmpty(), "clearAll should remove stored task records");
        check(repository.get(uuid(14)) == null, "clearAll should make task IDs unavailable");
        check("keep-me".equals(context.preferences.getString("unrelated_setting", null)), "clearAll must preserve unrelated preferences");
    }

    private static void testInMemoryRepository() {
        InMemoryTaskRepository repository = new InMemoryTaskRepository();
        repository.save(record(1, 10L, 15L, "PENDING"));
        repository.save(record(2, 20L, 25L, "SUCCEEDED"));
        check(repository.getLatest().taskId.equals(uuid(2)), "in-memory latest should point at newest task");
        check(repository.listRecent(1).get(0).taskId.equals(uuid(2)), "in-memory recent list should be newest first");
        check(repository.clearAll(), "in-memory clearAll should succeed");
        check(repository.getLatest() == null && repository.listRecent(12).isEmpty(), "in-memory clearAll should empty records and latest ID");
    }

    private static TaskRecord record(int index, long created, long updated, String status) {
        return new TaskRecord(uuid(index), "connection_check", status, created, updated);
    }

    private static String uuid(int index) {
        return String.format("00000000-0000-0000-0000-%012x", index);
    }

    private static void check(boolean condition, String message) {
        assertions++;
        if (!condition) throw new AssertionError(message);
    }

    private static final class TestContext extends Context {
        final MemorySharedPreferences preferences = new MemorySharedPreferences();
        @Override public Context getApplicationContext() { return this; }
        @Override public SharedPreferences getSharedPreferences(String name, int mode) { return preferences; }
    }

    private static final class MemorySharedPreferences implements SharedPreferences {
        private final Map<String, Object> values = new LinkedHashMap<>();

        @Override public synchronized Map<String, ?> getAll() { return new LinkedHashMap<>(values); }
        @Override public synchronized String getString(String key, String defaultValue) {
            Object value = values.get(key);
            return value instanceof String ? (String) value : defaultValue;
        }
        @Override public Editor edit() { return new MemoryEditor(); }

        private final class MemoryEditor implements Editor {
            private final Map<String, String> puts = new LinkedHashMap<>();
            private final List<String> removals = new ArrayList<>();
            @Override public Editor putString(String key, String value) { puts.put(key, value); removals.remove(key); return this; }
            @Override public Editor remove(String key) { puts.remove(key); removals.add(key); return this; }
            @Override public boolean commit() {
                synchronized (MemorySharedPreferences.this) {
                    for (String key : removals) values.remove(key);
                    values.putAll(puts);
                }
                return true;
            }
        }
    }
}
JAVA

javac -d "$TEMP_DIR/classes" \
  "$STUB_DIR/android/content/SharedPreferences.java" \
  "$STUB_DIR/android/content/Context.java" \
  "$STUB_DIR/com/pavliksvr34/cyberstudio/companion/TaskRecord.java" \
  "$MODULE_DIR/app/src/main/java/com/pavliksvr34/cyberstudio/companion/TaskRepository.java" \
  "$MODULE_DIR/app/src/main/java/com/pavliksvr34/cyberstudio/companion/SharedPreferencesTaskRepository.java" \
  "$MODULE_DIR/app/src/main/java/com/pavliksvr34/cyberstudio/companion/InMemoryTaskRepository.java" \
  "$STUB_DIR/com/pavliksvr34/cyberstudio/companion/TaskRepositorySmokeTest.java"
java -cp "$TEMP_DIR/classes" com.pavliksvr34.cyberstudio.companion.TaskRepositorySmokeTest
