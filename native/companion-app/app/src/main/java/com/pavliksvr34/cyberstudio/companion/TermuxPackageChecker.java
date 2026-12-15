package com.pavliksvr34.cyberstudio.companion;

/** Read-only preflight contract for the official Termux package. */
public interface TermuxPackageChecker {

    String TERMUX_PACKAGE_NAME = "com.termux";
    String RUN_COMMAND_PERMISSION = "com.termux.permission.RUN_COMMAND";

    Snapshot inspect();

    final class Snapshot {
        public final boolean termuxInstalled;
        public final boolean runCommandPermissionGranted;
        public final String versionName;

        public Snapshot(boolean termuxInstalled, boolean runCommandPermissionGranted, String versionName) {
            this.termuxInstalled = termuxInstalled;
            this.runCommandPermissionGranted = runCommandPermissionGranted;
            this.versionName = versionName;
        }
    }
}
