package com.pavliksvr34.cyberstudio.companion;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Typed, bounded package action request. It contains data only and cannot carry shell text. */
public final class PackageActionRequest {

    public static final int MAX_PACKAGES = 12;
    public static final int MAX_TOTAL_NAME_CHARS = 512;

    public enum Type {
        REFRESH_INDEX("package_index_refresh"),
        UPGRADE_ALL("package_upgrade"),
        INSTALL("package_install"),
        REMOVE("package_remove");

        public final String scenarioId;

        Type(String scenarioId) {
            this.scenarioId = scenarioId;
        }
    }

    private final Type type;
    private final List<String> packageNames;

    private PackageActionRequest(Type type, List<String> packageNames) {
        this.type = type;
        this.packageNames = Collections.unmodifiableList(new ArrayList<>(packageNames));
    }

    /** Returns null for unknown action IDs, unexpected package fields, invalid names, or oversized lists. */
    public static PackageActionRequest create(String actionId, String[] rawPackageNames) {
        Type type = typeForId(actionId);
        if (type == null) return null;

        String[] supplied = rawPackageNames == null ? new String[0] : rawPackageNames.clone();
        if (type == Type.INSTALL || type == Type.REMOVE) {
            if (supplied.length < 1 || supplied.length > MAX_PACKAGES) return null;
        } else if (supplied.length != 0) {
            return null;
        }

        List<String> names = new ArrayList<>(supplied.length);
        Set<String> unique = new HashSet<>();
        int totalChars = 0;
        for (String rawName : supplied) {
            String name = PackageName.normalize(rawName);
            if (name == null || !unique.add(name)) return null;
            totalChars += name.length();
            if (totalChars > MAX_TOTAL_NAME_CHARS) return null;
            names.add(name);
        }
        return new PackageActionRequest(type, names);
    }

    public Type type() {
        return type;
    }

    public String scenarioId() {
        return type.scenarioId;
    }

    public List<String> packageNames() {
        return packageNames;
    }

    public String[] packageNamesArray() {
        return packageNames.toArray(new String[0]);
    }

    /** Safe audit summary built only from validated package IDs and a fixed action label. */
    public String summary() {
        switch (type) {
            case REFRESH_INDEX:
                return "Refresh package index";
            case UPGRADE_ALL:
                return "Upgrade all installed packages";
            case INSTALL:
                return "Install: " + joinNames();
            case REMOVE:
                return "Remove: " + joinNames();
            default:
                throw new IllegalStateException("Unsupported package action type.");
        }
    }

    private String joinNames() {
        StringBuilder result = new StringBuilder();
        for (String name : packageNames) {
            if (result.length() > 0) result.append(", ");
            result.append(name);
        }
        return result.toString();
    }

    private static Type typeForId(String actionId) {
        if (actionId == null || actionId.length() > 32) return null;
        for (Type type : Type.values()) {
            if (type.scenarioId.equals(actionId)) return type;
        }
        return null;
    }
}
