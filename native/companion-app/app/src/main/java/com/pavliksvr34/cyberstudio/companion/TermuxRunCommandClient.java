package com.pavliksvr34.cyberstudio.companion;

/** Typed native adapter contract; no implementation in this stage sends any Intent. */
public interface TermuxRunCommandClient {

    SubmissionResult submit(ScenarioDescriptor scenario);

    final class SubmissionResult {
        public enum Status { NOT_IMPLEMENTED }

        public final Status status;
        public final String message;

        public SubmissionResult(Status status, String message) {
            this.status = status;
            this.message = message;
        }
    }
}
