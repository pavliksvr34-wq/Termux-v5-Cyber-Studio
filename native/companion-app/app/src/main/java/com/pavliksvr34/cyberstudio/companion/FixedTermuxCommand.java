package com.pavliksvr34.cyberstudio.companion;

/** Immutable argv specifications for the fixed, typed Termux scenarios the companion may dispatch. */
final class FixedTermuxCommand {

    private static final String PRINTF_EXECUTABLE = "/data/data/com.termux/files/usr/bin/printf";
    private static final String APT_CACHE_EXECUTABLE = "/data/data/com.termux/files/usr/bin/apt-cache";
    private static final String APT_GET_EXECUTABLE = "/data/data/com.termux/files/usr/bin/apt-get";
    private static final String CONNECTION_MARKER_FORMAT = "CYBER_STUDIO_RUN_COMMAND_OK\\n";

    private final String executable;
    private final String[] arguments;

    private FixedTermuxCommand(String executable, String... arguments) {
        this.executable = executable;
        this.arguments = arguments.clone();
    }

    static FixedTermuxCommand connectionCheck() {
        return new FixedTermuxCommand(PRINTF_EXECUTABLE, CONNECTION_MARKER_FORMAT);
    }

    static FixedTermuxCommand packageSearch(String rawQuery) {
        String query = PackageSearchQuery.normalize(rawQuery);
        if (query == null) return null;
        return new FixedTermuxCommand(APT_CACHE_EXECUTABLE, "--no-generate", "search", query);
    }

    static FixedTermuxCommand packageDetails(String rawPackageName) {
        String packageName = PackageName.normalize(rawPackageName);
        if (packageName == null) return null;
        return new FixedTermuxCommand(APT_CACHE_EXECUTABLE, "--no-generate", "show", packageName);
    }

    static FixedTermuxCommand packageAction(PackageActionRequest request) {
        if (request == null) return null;
        switch (request.type()) {
            case REFRESH_INDEX:
                return new FixedTermuxCommand(APT_GET_EXECUTABLE, "update");
            case UPGRADE_ALL:
                return new FixedTermuxCommand(APT_GET_EXECUTABLE, "-y", "upgrade");
            case INSTALL:
                return packageListCommand("install", request.packageNamesArray());
            case REMOVE:
                return packageListCommand("remove", request.packageNamesArray());
            default:
                return null;
        }
    }

    static FixedTermuxCommand selectedScript(TermuxScriptRequest request) {
        if (request == null) return null;
        TermuxHomeDocument.Interpreter interpreter = request.interpreter();
        if (interpreter == TermuxHomeDocument.Interpreter.PYTHON || interpreter == TermuxHomeDocument.Interpreter.NODE) {
            return new FixedTermuxCommand(interpreter.executable, request.documentPath());
        }
        return null;
    }

    private static FixedTermuxCommand packageListCommand(String verb, String[] packageNames) {
        if (packageNames == null || packageNames.length < 1 || packageNames.length > PackageActionRequest.MAX_PACKAGES) {
            return null;
        }
        String[] arguments = new String[packageNames.length + 2];
        arguments[0] = "-y";
        arguments[1] = verb;
        for (int i = 0; i < packageNames.length; i++) {
            String validated = PackageName.normalize(packageNames[i]);
            if (validated == null) return null;
            arguments[i + 2] = validated;
        }
        return new FixedTermuxCommand(APT_GET_EXECUTABLE, arguments);
    }

    String executable() {
        return executable;
    }

    String[] arguments() {
        return arguments.clone();
    }
}
