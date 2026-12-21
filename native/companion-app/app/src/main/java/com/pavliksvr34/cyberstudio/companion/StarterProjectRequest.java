package com.pavliksvr34.cyberstudio.companion;

/** A fixed, dependency-free starter project to create under a user-selected Termux HOME folder. */
public final class StarterProjectRequest {

    private final String projectName;
    private final StarterTemplateCatalog.Template template;

    private StarterProjectRequest(String projectName, StarterTemplateCatalog.Template template) {
        this.projectName = projectName;
        this.template = template;
    }

    public static StarterProjectRequest create(String rawProjectName, String templateId) {
        if (!FileWriteRequest.isValidName(rawProjectName)) return null;
        StarterTemplateCatalog.Template template = StarterTemplateCatalog.find(templateId);
        if (template == null) return null;
        if (FileWriteRequest.create(template.fileName, template.content) == null) return null;
        return new StarterProjectRequest(rawProjectName, template);
    }

    public String projectName() {
        return projectName;
    }

    public StarterTemplateCatalog.Template template() {
        return template;
    }

    public FileWriteRequest[] files() {
        String readme = "# " + projectName + "\n\n"
            + "Starter project created by Cyber Studio. Review every source file before running it.\n";
        return new FileWriteRequest[] {
            FileWriteRequest.create(template.fileName, template.content),
            FileWriteRequest.create("README.md", readme)
        };
    }

    public String summary() {
        return "Create starter project: " + projectName + " (" + template.id + ")";
    }
}
