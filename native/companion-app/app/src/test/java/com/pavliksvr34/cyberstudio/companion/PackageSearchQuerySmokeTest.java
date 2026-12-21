package com.pavliksvr34.cyberstudio.companion;

public final class PackageSearchQuerySmokeTest {
    private static int assertions;

    public static void main(String[] args) {
        equal(null, PackageSearchQuery.normalize(null), "null query");
        equal(null, PackageSearchQuery.normalize(""), "empty query");
        equal(null, PackageSearchQuery.normalize(" a "), "single-character query");
        equal("nodejs-lts", PackageSearchQuery.normalize("  nodejs-lts  "), "trimmed package name");
        equal("python requests", PackageSearchQuery.normalize("python    requests"), "collapsed search spaces");
        equal("lib_foo2", PackageSearchQuery.normalize("lib_foo2"), "allowed letters, digits, underscore");
        equal("termux-api", PackageSearchQuery.normalize("termux-api"), "allowed hyphen");
        equal("Apt Cache", PackageSearchQuery.normalize("Apt Cache"), "letter case preserved");

        for (String rejected : new String[] {
            "a;id", "x$(id)", "foo|bar", "foo/bar", "../x", "foo*", "foo?", "foo+bar",
            "foo.bar", "foo\nbar", "foo\tbar", "\u043F\u0430\u043A\u0435\u0442", "'python'", "--help"
        }) {
            equal(null, PackageSearchQuery.normalize(rejected), "unsafe query rejected: " + rejected);
        }

        StringBuilder maximum = new StringBuilder();
        for (int i = 0; i < PackageSearchQuery.MAX_LENGTH; i++) maximum.append('a');
        equal(PackageSearchQuery.MAX_LENGTH, PackageSearchQuery.normalize(maximum.toString()).length(), "64-character maximum accepted");
        maximum.append('a');
        equal(null, PackageSearchQuery.normalize(maximum.toString()), "65-character query rejected");
        equal(null, PackageSearchQuery.normalize("   "), "whitespace-only query");
        equal(null, PackageSearchQuery.normalize("a  "), "query below minimum after trimming");
        equal(null, PackageSearchQuery.normalize("\tpython"), "tab before query is rejected, not silently trimmed");
        equal(null, PackageSearchQuery.normalize("python\n"), "newline after query is rejected, not silently trimmed");
        equal(null, PackageSearchQuery.normalize(repeat(' ', PackageSearchQuery.MAX_LENGTH + 1)), "oversized raw padding is rejected before normalization");

        System.out.println("PASS: " + assertions + " package-search query assertions (restricted alphabet, bounds, and injection-character rejection)");
    }

    private static String repeat(char character, int count) {
        StringBuilder value = new StringBuilder(count);
        for (int i = 0; i < count; i++) value.append(character);
        return value.toString();
    }

    private static void equal(Object expected, Object actual, String message) {
        assertions++;
        if (expected == null ? actual != null : !expected.equals(actual)) {
            throw new AssertionError(message + ": expected <" + expected + "> but was <" + actual + ">");
        }
    }
}
