package com.pavliksvr34.cyberstudio.companion;

import java.util.List;

/** Small app-private task result store used by the RUN_COMMAND callback receiver and dashboard. */
public interface TaskRepository {
    TaskRecord get(String taskId);
    TaskRecord getLatest();
    List<TaskRecord> listRecent(int limit);
    void save(TaskRecord record);
    boolean clearAll();
}
