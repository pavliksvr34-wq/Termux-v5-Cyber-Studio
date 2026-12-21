package com.pavliksvr34.cyberstudio.companion;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;

/** Private callback endpoint for the allowlisted fixed RUN_COMMAND actions. */
public final class RunCommandCallbackReceiver extends BroadcastReceiver {

    private static final String ACTION_RESULT = "com.pavliksvr34.cyberstudio.companion.RUN_COMMAND_RESULT";
    private static final String EXTRA_TASK_ID = "cyberstudio.task_id";
    private static final String EXTRA_RESULT_BUNDLE = "result";
    private static final String EXTRA_STDOUT = "stdout";
    private static final String EXTRA_STDERR = "stderr";
    private static final String EXTRA_EXIT_CODE = "exitCode";
    private static final String EXTRA_ERROR_CODE = "err";
    private static final String EXTRA_ERROR_MESSAGE = "errmsg";
    private static final String EXTRA_STDOUT_ORIGINAL_LENGTH = "stdout_original_length";
    private static final String EXTRA_STDERR_ORIGINAL_LENGTH = "stderr_original_length";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || !ACTION_RESULT.equals(intent.getAction())) return;

        final String taskId;
        try {
            taskId = intent.getStringExtra(EXTRA_TASK_ID);
        } catch (RuntimeException ignored) {
            return;
        }
        if (taskId == null || !taskId.matches("[0-9a-fA-F-]{36}")) return;

        TaskRepository repository = new SharedPreferencesTaskRepository(context);
        TaskRecord pending = repository.get(taskId);
        if (pending == null || !TaskRecord.PENDING.equals(pending.status)) return;

        final Bundle bundle;
        try {
            bundle = intent.getBundleExtra(EXTRA_RESULT_BUNDLE);
        } catch (RuntimeException ignored) {
            saveInvalidResult(repository, pending, "Termux callback contained invalid bundle data.");
            return;
        }
        if (bundle == null) {
            saveInvalidResult(repository, pending, "Termux callback did not contain a result bundle.");
            return;
        }
        if (!bundle.containsKey(EXTRA_ERROR_CODE)) {
            saveInvalidResult(repository, pending, "Termux callback omitted its internal result code.");
            return;
        }

        final TaskResultParser.Result result;
        try {
            result = TaskResultParser.parse(
                pending.scenarioId,
                bundle.getString(EXTRA_STDOUT),
                bundle.getString(EXTRA_STDERR),
                bundle.containsKey(EXTRA_EXIT_CODE),
                bundle.getInt(EXTRA_EXIT_CODE, 0),
                bundle.getInt(EXTRA_ERROR_CODE, 0),
                bundle.getString(EXTRA_ERROR_MESSAGE),
                bundle.getString(EXTRA_STDOUT_ORIGINAL_LENGTH),
                bundle.getString(EXTRA_STDERR_ORIGINAL_LENGTH)
            );
        } catch (RuntimeException ignored) {
            saveInvalidResult(repository, pending, "Termux callback contained fields of unexpected types.");
            return;
        }

        repository.save(pending.complete(
            result.status.name(),
            result.stdout,
            result.stderr,
            result.exitCode,
            result.termuxErrorCode,
            result.termuxErrorMessage,
            result.stdoutOriginalLength,
            result.stderrOriginalLength
        ));
    }

    private static void saveInvalidResult(TaskRepository repository, TaskRecord pending, String message) {
        repository.save(pending.complete(TaskRecord.INVALID_RESULT, "", "", null, 0, message, 0, 0));
    }
}
