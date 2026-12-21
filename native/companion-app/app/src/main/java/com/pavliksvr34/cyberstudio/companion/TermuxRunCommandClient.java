package com.pavliksvr34.cyberstudio.companion;

import org.json.JSONException;
import org.json.JSONObject;

/** Narrow client contract for fixed actions; package inputs are validated data, never commands. */
public interface TermuxRunCommandClient {

    SubmissionResult submit(ScenarioDescriptor scenario);

    SubmissionResult searchPackages(String query);

    SubmissionResult inspectPackage(String packageName);

    /** Called only after MainActivity displays and receives the native confirmation for a typed action. */
    SubmissionResult submitPackageAction(PackageActionRequest request);

    /** Runs only a SAF-selected, validated Python or Node.js file with a fixed interpreter and no arguments. */
    SubmissionResult submitSelectedScript(TermuxScriptRequest request);

    final class SubmissionResult {
        public enum Status {
            SUBMITTED,
            TERMUX_NOT_INSTALLED,
            PERMISSION_UNAVAILABLE,
            PERMISSION_REQUIRED,
            SERVICE_UNAVAILABLE,
            INVALID_QUERY,
            INVALID_PACKAGE_NAME,
            INVALID_PACKAGE_LIST,
            INVALID_SCRIPT,
            UNSUPPORTED_SCENARIO,
            DISPATCH_FAILED
        }

        public final Status status;
        public final String taskId;
        public final String message;

        public SubmissionResult(Status status, String taskId, String message) {
            this.status = status;
            this.taskId = taskId;
            this.message = message == null ? "" : message;
        }

        public String toJson() {
            JSONObject json = new JSONObject();
            try {
                json.put("status", status.name());
                json.put("taskId", taskId == null ? JSONObject.NULL : taskId);
                json.put("message", message);
            } catch (JSONException ignored) {
                return "{}";
            }
            return json.toString();
        }
    }
}
