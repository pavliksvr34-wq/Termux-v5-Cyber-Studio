package com.pavliksvr34.cyberstudio.companion;

/** Inert Stage 6 implementation. It accepts typed metadata and always reports not implemented. */
public final class StubTermuxRunCommandClient implements TermuxRunCommandClient {

    @Override
    public SubmissionResult submit(ScenarioDescriptor scenario) {
        return new SubmissionResult(
            SubmissionResult.Status.NOT_IMPLEMENTED,
            "Command dispatch is not implemented in Stage 6."
        );
    }
}
