package com.pavliksvr34.cyberstudio.companion;

public final class StarterTemplateCatalogSmokeTest {
    private static int assertions;

    public static void main(String[] args) {
        check(StarterTemplateCatalog.find(null) == null, "null identifier rejected");
        check(StarterTemplateCatalog.find("") == null, "empty identifier rejected");
        check(StarterTemplateCatalog.find("python-hello-extra") == null, "unknown identifier rejected");
        check(StarterTemplateCatalog.find("x".repeat(1024)) == null, "oversized identifier rejected");

        StarterTemplateCatalog.Template python = StarterTemplateCatalog.find(StarterTemplateCatalog.PYTHON_HELLO);
        equal("python-hello", python.id, "Python fixed ID");
        equal("hello.py", python.fileName, "Python file name");
        equal("text/x-python", python.mimeType, "Python MIME type");
        check(python.content.contains("def main()"), "Python entry function");
        check(python.content.contains("Hello from Cyber Studio!"), "Python greeting");
        check(python.content.endsWith("\n"), "Python trailing newline");

        StarterTemplateCatalog.Template node = StarterTemplateCatalog.find(StarterTemplateCatalog.NODE_HELLO);
        equal("node-hello", node.id, "Node fixed ID");
        equal("index.js", node.fileName, "Node file name");
        equal("text/javascript", node.mimeType, "Node MIME type");
        check(node.content.contains("\"use strict\";"), "Node strict mode");
        check(node.content.contains("console.log(\"Hello from Cyber Studio!\")"), "Node greeting");
        check(node.content.endsWith("\n"), "Node trailing newline");

        StarterTemplateCatalog.Template cpp = StarterTemplateCatalog.find(StarterTemplateCatalog.CPP_HELLO);
        equal("cpp-hello", cpp.id, "C++ fixed ID");
        equal("main.cpp", cpp.fileName, "C++ file name");
        equal("text/x-c++src", cpp.mimeType, "C++ MIME type");
        check(cpp.content.contains("#include <iostream>"), "C++ standard I/O include");
        check(cpp.content.contains("int main()"), "C++ entry point");
        check(cpp.content.contains("std::cout"), "C++ standard output");
        check(cpp.content.endsWith("\n"), "C++ trailing newline");

        for (StarterTemplateCatalog.Template template : new StarterTemplateCatalog.Template[] {python, node, cpp}) {
            check(template.content.length() <= 2048, template.id + " bounded content");
            check(!template.content.contains("RUN_COMMAND"), template.id + " contains no Termux action");
            check(!template.content.contains("pkg install"), template.id + " contains no package command");
            check(!template.content.contains("bash -c"), template.id + " contains no shell command");
            check(!template.content.contains("/data/data/"), template.id + " contains no private path");
            check(!template.content.contains("http://") && !template.content.contains("https://"), template.id + " contains no network fetch");
        }

        System.out.println("PASS: " + assertions + " fixed starter-template assertions (allowlist, names, previews, bounds, and no shell/network actions)");
    }

    private static void check(boolean condition, String message) {
        assertions++;
        if (!condition) throw new AssertionError(message);
    }

    private static void equal(String expected, String actual, String message) {
        assertions++;
        if (!expected.equals(actual)) throw new AssertionError(message + ": expected <" + expected + "> but was <" + actual + ">");
    }
}
