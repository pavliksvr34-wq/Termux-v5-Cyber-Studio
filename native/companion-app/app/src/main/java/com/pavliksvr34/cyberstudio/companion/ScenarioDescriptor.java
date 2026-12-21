package com.pavliksvr34.cyberstudio.companion;

/** Typed registry metadata only; intentionally contains no executable or shell command. */
public final class ScenarioDescriptor {

    public final String id;
    public final String title;

    public ScenarioDescriptor(String id, String title) {
        if (id == null || id.trim().isEmpty()) throw new IllegalArgumentException("id must not be empty");
        if (title == null || title.trim().isEmpty()) throw new IllegalArgumentException("title must not be empty");
        this.id = id;
        this.title = title;
    }
}
