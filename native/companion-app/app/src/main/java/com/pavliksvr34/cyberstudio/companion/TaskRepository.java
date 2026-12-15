package com.pavliksvr34.cyberstudio.companion;

import java.util.List;

/** Repository boundary for future task state; Stage 6 uses an in-memory stub only. */
public interface TaskRepository {
    List<TaskRecord> list();
    void save(TaskRecord record);
}
