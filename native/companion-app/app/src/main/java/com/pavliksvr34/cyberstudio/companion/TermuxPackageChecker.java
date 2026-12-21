package com.pavliksvr34.cyberstudio.companion;

/** Read-only preflight contract for the separately installed official Termux package. */
public interface TermuxPackageChecker {

    String TERMUX_PACKAGE_NAME = "com.termux";
    String RUN_COMMAND_PERMISSION = "com.termux.permission.RUN_COMMAND";
    String RUN_COMMAND_SERVICE_CLASS = "com.termux.app.RunCommandService";

    Snapshot inspect();

    final class Snapshot {
        public final boolean termuxInstalled;
        public final boolean runCommandPermissionDeclared;
        public final boolean runCommandPermissionGranted;
        public final boolean runCommandServiceAvailable;
        public final String versionName;

        public Snapshot(
            boolean termuxInstalled,
            boolean runCommandPermissionDeclared,
            boolean runCommandPermissionGranted,
            boolean runCommandServiceAvailable,
            String versionName
        ) {
            this.termuxInstalled = termuxInstalled;
            this.runCommandPermissionDeclared = runCommandPermissionDeclared;
            this.runCommandPermissionGranted = runCommandPermissionGranted;
            this.runCommandServiceAvailable = runCommandServiceAvailable;
            this.versionName = versionName;
        }
    }
}
