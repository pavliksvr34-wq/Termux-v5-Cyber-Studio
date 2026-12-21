package com.pavliksvr34.cyberstudio.companion;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import java.util.UUID;

/** Runs only fixed typed Termux actions; selected scripts use a fixed interpreter and validated HOME path. */
public final class AndroidTermuxRunCommandClient implements TermuxRunCommandClient {

    private static final String ACTION_RUN_COMMAND = "com.termux.RUN_COMMAND";
    private static final String ACTION_RESULT = "com.pavliksvr34.cyberstudio.companion.RUN_COMMAND_RESULT";
    private static final String EXTRA_TASK_ID = "cyberstudio.task_id";
    private static final String EXTRA_COMMAND_PATH = "com.termux.RUN_COMMAND_PATH";
    private static final String EXTRA_ARGUMENTS = "com.termux.RUN_COMMAND_ARGUMENTS";
    private static final String EXTRA_WORKDIR = "com.termux.RUN_COMMAND_WORKDIR";
    private static final String EXTRA_RUNNER = "com.termux.RUN_COMMAND_RUNNER";
    private static final String EXTRA_PENDING_INTENT = "com.termux.RUN_COMMAND_PENDING_INTENT";
    private static final String EXTRA_COMMAND_LABEL = "com.termux.RUN_COMMAND_COMMAND_LABEL";
    private static final String EXTRA_COMMAND_DESCRIPTION = "com.termux.RUN_COMMAND_COMMAND_DESCRIPTION";

    private static final String RUNNER = "app-shell";

    private final Context appContext;
    private final TermuxPackageChecker packageChecker;
    private final TaskRepository taskRepository;

    public AndroidTermuxRunCommandClient(
        Context context,
        TermuxPackageChecker packageChecker,
        TaskRepository taskRepository
    ) {
        this.appContext = context.getApplicationContext();
        this.packageChecker = packageChecker;
        this.taskRepository = taskRepository;
    }

    @Override
    public SubmissionResult submit(ScenarioDescriptor scenario) {
        if (scenario == null || !FixedScenarioRegistry.CONNECTION_CHECK_ID.equals(scenario.id)) {
            return unsupported();
        }
        ScenarioDescriptor fixedScenario = new ScenarioDescriptor(
            FixedScenarioRegistry.CONNECTION_CHECK_ID,
            "Termux connection check"
        );
        SubmissionResult preflightFailure = preflight();
        if (preflightFailure != null) return preflightFailure;
        FixedTermuxCommand command = FixedTermuxCommand.connectionCheck();
        return dispatch(
            fixedScenario,
            command.executable(),
            command.arguments(),
            "Cyber Studio connection check",
            "Prints one fixed marker; no user command or file is supplied."
        );
    }

    @Override
    public SubmissionResult searchPackages(String rawQuery) {
        FixedTermuxCommand command = FixedTermuxCommand.packageSearch(rawQuery);
        if (command == null) {
            return new SubmissionResult(
                SubmissionResult.Status.INVALID_QUERY,
                null,
                "Search term must be 2-64 ASCII letters, digits, spaces, hyphens, or underscores."
            );
        }
        ScenarioDescriptor fixedScenario = new ScenarioDescriptor(
            FixedScenarioRegistry.PACKAGE_SEARCH_ID,
            "Search cached Termux package index"
        );
        SubmissionResult preflightFailure = preflight();
        if (preflightFailure != null) return preflightFailure;
        return dispatch(
            fixedScenario,
            command.executable(),
            command.arguments(),
            "Cyber Studio package search",
            "Read-only search of Termux's existing package cache with cache regeneration disabled; no network, index refresh, install, or file write."
        );
    }

    @Override
    public SubmissionResult inspectPackage(String rawName) {
        FixedTermuxCommand command = FixedTermuxCommand.packageDetails(rawName);
        if (command == null) {
            return new SubmissionResult(
                SubmissionResult.Status.INVALID_PACKAGE_NAME,
                null,
                "Package name must be 1-64 lowercase ASCII letters, digits, plus signs, hyphens, or periods."
            );
        }
        ScenarioDescriptor fixedScenario = new ScenarioDescriptor(
            FixedScenarioRegistry.PACKAGE_DETAILS_ID,
            "Show cached Termux package metadata"
        );
        SubmissionResult preflightFailure = preflight();
        if (preflightFailure != null) return preflightFailure;
        return dispatch(
            fixedScenario,
            command.executable(),
            command.arguments(),
            "Cyber Studio package metadata",
            "Read-only metadata lookup in Termux's existing package cache; regeneration disabled; no network or package changes."
        );
    }

    /** Dispatches a typed state-changing package action only after native confirmation by the caller. */
    @Override
    public SubmissionResult submitPackageAction(PackageActionRequest request) {
        if (request == null) {
            return new SubmissionResult(
                SubmissionResult.Status.INVALID_PACKAGE_LIST,
                null,
                "Package action request is invalid."
            );
        }
        FixedTermuxCommand command = FixedTermuxCommand.packageAction(request);
        if (command == null) return unsupported();
        ScenarioDescriptor fixedScenario = new FixedScenarioRegistry().findById(request.scenarioId());
        if (fixedScenario == null) return unsupported();
        SubmissionResult preflightFailure = preflight();
        if (preflightFailure != null) return preflightFailure;

        String commandLabel;
        String commandDescription;
        switch (request.type()) {
            case REFRESH_INDEX:
                commandLabel = "Cyber Studio package-index refresh";
                commandDescription = "Refreshes package indexes from the repositories configured in Termux. Network access and cache writes are expected.";
                break;
            case UPGRADE_ALL:
                commandLabel = "Cyber Studio package upgrade";
                commandDescription = "Upgrades available Termux packages after explicit native confirmation. Packages may be downloaded and changed.";
                break;
            case INSTALL:
                commandLabel = "Cyber Studio package install";
                commandDescription = "Installs the exact validated package IDs after explicit native confirmation; APT may also resolve dependencies and use the network.";
                break;
            case REMOVE:
                commandLabel = "Cyber Studio package removal";
                commandDescription = "Removes the exact validated package IDs after explicit native confirmation. APT may report related dependency effects.";
                break;
            default:
                return unsupported();
        }

        return dispatch(
            fixedScenario,
            command.executable(),
            command.arguments(),
            commandLabel,
            commandDescription,
            request.summary()
        );
    }

    /** Called only after the Activity's native per-run confirmation for a selected .py or .js file. */
    @Override
    public SubmissionResult submitSelectedScript(TermuxScriptRequest request) {
        if (request == null || TermuxScriptRequest.create(
            request.documentPath(), request.displayName(), request.sha256(), request.byteLength()
        ) == null) {
            return new SubmissionResult(
                SubmissionResult.Status.INVALID_SCRIPT,
                null,
                "Selected script metadata or HOME path is invalid."
            );
        }
        FixedTermuxCommand command = FixedTermuxCommand.selectedScript(request);
        if (command == null) return unsupported();
        ScenarioDescriptor fixedScenario = new FixedScenarioRegistry().findById(request.scenarioId());
        if (fixedScenario == null) return unsupported();
        SubmissionResult preflightFailure = preflight();
        if (preflightFailure != null) return preflightFailure;

        String commandLabel = request.interpreter() == TermuxHomeDocument.Interpreter.PYTHON
            ? "Cyber Studio selected Python script"
            : "Cyber Studio selected Node.js script";
        String commandDescription = "Runs one SAF-selected UTF-8 script under Termux HOME with a fixed interpreter, fixed HOME working directory, no caller arguments, no shell text, and explicit native confirmation. SHA-256: "
            + request.sha256();
        return dispatch(
            fixedScenario,
            command.executable(),
            command.arguments(),
            commandLabel,
            commandDescription,
            request.summary(),
            TermuxHomeDocument.HOME_PATH
        );
    }

    private SubmissionResult preflight() {
        TermuxPackageChecker.Snapshot snapshot = packageChecker.inspect();
        if (!snapshot.termuxInstalled) {
            return new SubmissionResult(SubmissionResult.Status.TERMUX_NOT_INSTALLED, null, "Termux package was not found.");
        }
        if (!snapshot.runCommandPermissionDeclared) {
            return new SubmissionResult(SubmissionResult.Status.PERMISSION_UNAVAILABLE, null, "Termux did not declare RUN_COMMAND permission.");
        }
        if (!snapshot.runCommandPermissionGranted) {
            return new SubmissionResult(SubmissionResult.Status.PERMISSION_REQUIRED, null, "RUN_COMMAND permission is not granted.");
        }
        if (!snapshot.runCommandServiceAvailable) {
            return new SubmissionResult(SubmissionResult.Status.SERVICE_UNAVAILABLE, null, "Termux RUN_COMMAND service is unavailable.");
        }
        return null;
    }

    private SubmissionResult dispatch(
        ScenarioDescriptor scenario,
        String executable,
        String[] arguments,
        String commandLabel,
        String commandDescription
    ) {
        return dispatch(scenario, executable, arguments, commandLabel, commandDescription, "");
    }

    private SubmissionResult dispatch(
        ScenarioDescriptor scenario,
        String executable,
        String[] arguments,
        String commandLabel,
        String commandDescription,
        String actionSummary
    ) {
        return dispatch(scenario, executable, arguments, commandLabel, commandDescription, actionSummary, null);
    }

    private SubmissionResult dispatch(
        ScenarioDescriptor scenario,
        String executable,
        String[] arguments,
        String commandLabel,
        String commandDescription,
        String actionSummary,
        String workingDirectory
    ) {
        String taskId = UUID.randomUUID().toString();
        TaskRecord pending = TaskRecord.pending(taskId, scenario.id, actionSummary);
        taskRepository.save(pending);

        PendingIntent callback = null;
        try {
            Intent callbackIntent = new Intent(appContext, RunCommandCallbackReceiver.class)
                .setAction(ACTION_RESULT)
                .setPackage(appContext.getPackageName())
                .putExtra(EXTRA_TASK_ID, taskId);
            int flags = PendingIntent.FLAG_ONE_SHOT | PendingIntent.FLAG_CANCEL_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) flags |= PendingIntent.FLAG_MUTABLE;
            int requestCode = taskId.hashCode() & 0x7fffffff;
            callback = PendingIntent.getBroadcast(appContext, requestCode, callbackIntent, flags);

            Intent runCommandIntent = new Intent(ACTION_RUN_COMMAND)
                .setClassName(TermuxPackageChecker.TERMUX_PACKAGE_NAME, TermuxPackageChecker.RUN_COMMAND_SERVICE_CLASS)
                .putExtra(EXTRA_COMMAND_PATH, executable)
                .putExtra(EXTRA_ARGUMENTS, arguments.clone())
                .putExtra(EXTRA_RUNNER, RUNNER)
                .putExtra(EXTRA_COMMAND_LABEL, commandLabel)
                .putExtra(EXTRA_COMMAND_DESCRIPTION, commandDescription)
                .putExtra(EXTRA_PENDING_INTENT, callback);
            if (workingDirectory != null && !workingDirectory.isEmpty()) {
                runCommandIntent.putExtra(EXTRA_WORKDIR, workingDirectory);
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                appContext.startForegroundService(runCommandIntent);
            } else {
                appContext.startService(runCommandIntent);
            }
            return new SubmissionResult(SubmissionResult.Status.SUBMITTED, taskId, "Request dispatched to Termux RUN_COMMAND.");
        } catch (RuntimeException exception) {
            if (callback != null) {
                try {
                    callback.cancel();
                } catch (RuntimeException ignored) {
                    // Keep the original dispatch failure as the task's visible status.
                }
            }
            taskRepository.save(pending.dispatchFailed(exception.getClass().getSimpleName()));
            return new SubmissionResult(
                SubmissionResult.Status.DISPATCH_FAILED,
                taskId,
                exception.getClass().getSimpleName()
            );
        }
    }

    private static SubmissionResult unsupported() {
        return new SubmissionResult(SubmissionResult.Status.UNSUPPORTED_SCENARIO, null, "Scenario is not allowed.");
    }
}
