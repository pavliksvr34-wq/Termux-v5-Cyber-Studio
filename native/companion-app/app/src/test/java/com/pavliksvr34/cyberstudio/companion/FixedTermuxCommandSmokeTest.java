package com.pavliksvr34.cyberstudio.companion;

import java.util.Arrays;

/** JDK-only checks for the exact executable/argv tuples accepted by the Termux wrapper. */
public final class FixedTermuxCommandSmokeTest {

    private static final String APT_CACHE = "/data/data/com.termux/files/usr/bin/apt-cache";
    private static final String APT_GET = "/data/data/com.termux/files/usr/bin/apt-get";
    private static int assertions;

    private FixedTermuxCommandSmokeTest() { }

    public static void main(String[] args) {
        testConnectionCheck();
        testPackageSearch();
        testPackageDetails();
        testPackageActions();
        System.out.println("PASS: " + assertions + " fixed Termux executable/argv assertions");
    }

    private static void testConnectionCheck() {
        FixedTermuxCommand command = FixedTermuxCommand.connectionCheck();
        assertCommand(command,
            "/data/data/com.termux/files/usr/bin/printf",
            "CYBER_STUDIO_RUN_COMMAND_OK\\n"
        );
        String[] exposed = command.arguments();
        exposed[0] = "caller-controlled";
        assertArrayEquals(new String[] { "CYBER_STUDIO_RUN_COMMAND_OK\\n" }, command.arguments(), "arguments must be defensively copied");
    }

    private static void testPackageSearch() {
        assertCommand(FixedTermuxCommand.packageSearch("  python   requests  "), APT_CACHE,
            "--no-generate", "search", "python requests");
        assertCommand(FixedTermuxCommand.packageSearch("__"), APT_CACHE,
            "--no-generate", "search", "__");
        assertNull(FixedTermuxCommand.packageSearch(null), "null search input must be rejected");
        assertNull(FixedTermuxCommand.packageSearch("a"), "short search input must be rejected");
        assertNull(FixedTermuxCommand.packageSearch("-option"), "leading option input must be rejected");
        assertNull(FixedTermuxCommand.packageSearch("python\\n"), "newline search input must be rejected");
    }

    private static void testPackageDetails() {
        assertCommand(FixedTermuxCommand.packageDetails("libc++"), APT_CACHE,
            "--no-generate", "show", "libc++");
        assertCommand(FixedTermuxCommand.packageDetails("a"), APT_CACHE,
            "--no-generate", "show", "a");
        String longName = repeat('a', 64);
        assertCommand(FixedTermuxCommand.packageDetails(longName), APT_CACHE,
            "--no-generate", "show", longName);
        assertNull(FixedTermuxCommand.packageDetails(null), "null package name must be rejected");
        assertNull(FixedTermuxCommand.packageDetails(""), "empty package name must be rejected");
        assertNull(FixedTermuxCommand.packageDetails("-option"), "leading option input must be rejected");
        assertNull(FixedTermuxCommand.packageDetails("Python"), "uppercase package name must be rejected");
        assertNull(FixedTermuxCommand.packageDetails("python\\n"), "newline package name must be rejected");
        assertNull(FixedTermuxCommand.packageDetails(repeat('a', 65)), "overlong package name must be rejected");
        assertNull(FixedTermuxCommand.packageDetails("python;id"), "shell punctuation must be rejected");
    }

    private static void testPackageActions() {
        PackageActionRequest refresh = PackageActionRequest.create("package_index_refresh", null);
        assertCommand(FixedTermuxCommand.packageAction(refresh), APT_GET, "update");
        equal("index refresh summary is fixed", "Refresh package index", refresh.summary());

        PackageActionRequest upgrade = PackageActionRequest.create("package_upgrade", new String[0]);
        assertCommand(FixedTermuxCommand.packageAction(upgrade), APT_GET, "-y", "upgrade");
        equal("upgrade summary is fixed", "Upgrade all installed packages", upgrade.summary());

        String[] installNames = { "python", "git" };
        PackageActionRequest install = PackageActionRequest.create("package_install", installNames);
        installNames[0] = "caller-controlled";
        assertCommand(FixedTermuxCommand.packageAction(install), APT_GET, "-y", "install", "python", "git");
        equal("install preview contains only validated names", "Install: python, git", install.summary());
        String[] copiedNames = install.packageNamesArray();
        copiedNames[0] = "modified";
        assertArrayEquals(new String[] { "python", "git" }, install.packageNamesArray(), "package names must be defensively copied");

        PackageActionRequest remove = PackageActionRequest.create("package_remove", new String[] { "libc++" });
        assertCommand(FixedTermuxCommand.packageAction(remove), APT_GET, "-y", "remove", "libc++");
        equal("remove preview is exact", "Remove: libc++", remove.summary());

        assertNull(PackageActionRequest.create("unknown", new String[] { "python" }), "unknown package action must be rejected");
        assertNull(PackageActionRequest.create("package_install", null), "install without an exact package list must be rejected");
        assertNull(PackageActionRequest.create("package_remove", new String[0]), "remove without an exact package list must be rejected");
        assertNull(PackageActionRequest.create("package_upgrade", new String[] { "python" }), "global upgrade must not accept caller package arguments");
        assertNull(PackageActionRequest.create("package_index_refresh", new String[] { "python" }), "index refresh must not accept caller package arguments");
        assertNull(PackageActionRequest.create("package_install", new String[] { "python", "python" }), "duplicate package names must be rejected");
        assertNull(PackageActionRequest.create("package_install", new String[] { "python;id" }), "shell punctuation must be rejected");
        assertNull(PackageActionRequest.create("package_install", new String[] { "-option" }), "leading package options must be rejected");
        assertNull(PackageActionRequest.create("package_install", repeatArray("a", PackageActionRequest.MAX_PACKAGES + 1)), "oversized package list must be rejected");
        assertNull(PackageActionRequest.create("package_install", repeatArray("a".repeat(64), PackageActionRequest.MAX_PACKAGES)), "oversized aggregate package list must be rejected");
        assertNull(FixedTermuxCommand.packageAction(null), "null package action must be rejected");
    }

    private static String[] repeatArray(String value, int count) {
        String[] values = new String[count];
        Arrays.fill(values, value);
        return values;
    }

    private static void equal(String message, Object expected, Object actual) {
        assertions++;
        if (expected == null ? actual != null : !expected.equals(actual)) {
            throw new AssertionError(message + ": expected " + expected + ", got " + actual);
        }
    }

    private static void assertCommand(FixedTermuxCommand command, String expectedExecutable, String... expectedArguments) {
        assertions++;
        if (command == null) throw new AssertionError("expected fixed command to be valid");
        assertions++;
        if (!expectedExecutable.equals(command.executable())) {
            throw new AssertionError("wrong executable: " + command.executable());
        }
        assertArrayEquals(expectedArguments, command.arguments(), "wrong argv");
    }

    private static void assertArrayEquals(String[] expected, String[] actual, String message) {
        assertions++;
        if (!Arrays.equals(expected, actual)) {
            throw new AssertionError(message + ": expected " + Arrays.toString(expected) + ", got " + Arrays.toString(actual));
        }
    }

    private static void assertNull(Object value, String message) {
        assertions++;
        if (value != null) throw new AssertionError(message);
    }

    private static String repeat(char value, int count) {
        StringBuilder result = new StringBuilder(count);
        for (int i = 0; i < count; i++) result.append(value);
        return result.toString();
    }
}
