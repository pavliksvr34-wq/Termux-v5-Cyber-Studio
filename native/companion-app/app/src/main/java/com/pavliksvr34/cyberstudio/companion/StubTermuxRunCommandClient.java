package com.pavliksvr34.cyberstudio.companion;

/** Retained only for source compatibility with the early scaffold; production wiring uses AndroidTermuxRunCommandClient. */
@Deprecated
public final class StubTermuxRunCommandClient implements TermuxRunCommandClient {

    @Override
    public SubmissionResult submit(ScenarioDescriptor scenario) {
        return unsupported();
    }

    @Override
    public SubmissionResult searchPackages(String query) {
        return unsupported();
    }

    @Override
    public SubmissionResult inspectPackage(String packageName) {
        return unsupported();
    }

    @Override
    public SubmissionResult submitPackageAction(PackageActionRequest request) {
        return unsupported();
    }

    @Override
    public SubmissionResult submitSelectedScript(TermuxScriptRequest request) {
        return unsupported();
    }

    private static SubmissionResult unsupported() {
        return new SubmissionResult(
            SubmissionResult.Status.UNSUPPORTED_SCENARIO,
            null,
            "No command client was configured."
        );
    }
}
