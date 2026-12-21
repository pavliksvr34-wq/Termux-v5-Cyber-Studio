package com.pavliksvr34.cyberstudio.companion;

/** Fixed, dependency-free source starters copied only after an explicit user action. */
public final class StarterTemplateCatalog {

    public static final String PYTHON_HELLO = "python-hello";
    public static final String NODE_HELLO = "node-hello";
    public static final String CPP_HELLO = "cpp-hello";

    private static final Template[] TEMPLATES = {
        new Template(
            PYTHON_HELLO,
            "hello.py",
            "text/x-python",
            "def main() -> None:\n"
                + "    print(\"Hello from Cyber Studio!\")\n"
                + "\n"
                + "if __name__ == \"__main__\":\n"
                + "    main()\n"
        ),
        new Template(
            NODE_HELLO,
            "index.js",
            "text/javascript",
            "\"use strict\";\n"
                + "\n"
                + "function main() {\n"
                + "  console.log(\"Hello from Cyber Studio!\");\n"
                + "}\n"
                + "\n"
                + "main();\n"
        ),
        new Template(
            CPP_HELLO,
            "main.cpp",
            "text/x-c++src",
            "#include <iostream>\n"
                + "\n"
                + "int main() {\n"
                + "    std::cout << \"Hello from Cyber Studio!\\n\";\n"
                + "    return 0;\n"
                + "}\n"
        ),
    };

    private StarterTemplateCatalog() { }

    /** Only these fixed identifiers are accepted; callers cannot supply source text or paths. */
    public static Template find(String templateId) {
        if (templateId == null || templateId.length() > 32) return null;
        for (Template template : TEMPLATES) {
            if (template.id.equals(templateId)) return template;
        }
        return null;
    }

    public static final class Template {
        public final String id;
        public final String fileName;
        public final String mimeType;
        public final String content;

        private Template(String id, String fileName, String mimeType, String content) {
            this.id = id;
            this.fileName = fileName;
            this.mimeType = mimeType;
            this.content = content;
        }
    }
}
