package com.pavliksvr34.cyberstudio.companion;

public final class PackageNameSmokeTest {
    private static int assertions;

    private PackageNameSmokeTest() { }

    public static void main(String[] args) {
        equal(null, PackageName.normalize(null), "null name");
        equal(null, PackageName.normalize(""), "empty name");
        equal("a", PackageName.normalize("a"), "single lowercase letter");
        equal("termux-api", PackageName.normalize("termux-api"), "hyphenated package name");
        equal("libc++", PackageName.normalize("libc++"), "plus signs in package name");
        equal("python3.12", PackageName.normalize("python3.12"), "versioned package name");
        equal("1lib", PackageName.normalize("1lib"), "digit-leading package name");

        for (String rejected : new String[] {
            "Apt", "-apt", "--help", ".hidden", "foo_bar", "python requests", "foo\tbar", "foo\nbar",
            "../apt", "foo/bar", "pkg;id", "$(id)", "foo|bar", "foo=bar", "\u043F\u0430\u043A\u0435\u0442"
        }) {
            equal(null, PackageName.normalize(rejected), "invalid package identifier rejected: " + rejected);
        }

        StringBuilder maximum = new StringBuilder();
        for (int i = 0; i < PackageName.MAX_LENGTH; i++) maximum.append('a');
        equal(PackageName.MAX_LENGTH, PackageName.normalize(maximum.toString()).length(), "64-character name accepted");
        maximum.append('a');
        equal(null, PackageName.normalize(maximum.toString()), "65-character name rejected");

        System.out.println("PASS: " + assertions + " package-name assertions (identifier alphabet, option-injection rejection, and bounds)");
    }

    private static void equal(Object expected, Object actual, String message) {
        assertions++;
        if (expected == null ? actual != null : !expected.equals(actual)) {
            throw new AssertionError(message + ": expected <" + expected + "> but was <" + actual + ">");
        }
    }

    private static void equal(int expected, int actual, String message) {
        assertions++;
        if (expected != actual) {
            throw new AssertionError(message + ": expected <" + expected + "> but was <" + actual + ">");
        }
    }
}
