package com.pavliksvr34.cyberstudio.companion;

import java.util.Arrays;
import java.util.Collections;
import java.util.List;

/** Exposes only fixed typed actions; package inputs are bounded validated data, never shell text. */
public final class FixedScenarioRegistry implements ScenarioRegistry {

    public static final String CONNECTION_CHECK_ID = "connection_check";
    public static final String PACKAGE_SEARCH_ID = "package_search";
    public static final String PACKAGE_DETAILS_ID = "package_details";
    public static final String PACKAGE_INDEX_REFRESH_ID = "package_index_refresh";
    public static final String PACKAGE_INSTALL_ID = "package_install";
    public static final String PACKAGE_UPGRADE_ID = "package_upgrade";
    public static final String PACKAGE_REMOVE_ID = "package_remove";
    public static final String SCRIPT_RUN_PYTHON_ID = "selected_script_python";
    public static final String SCRIPT_RUN_NODE_ID = "selected_script_node";
    private static final ScenarioDescriptor CONNECTION_CHECK =
        new ScenarioDescriptor(CONNECTION_CHECK_ID, "Termux connection check");
    private static final ScenarioDescriptor PACKAGE_SEARCH =
        new ScenarioDescriptor(PACKAGE_SEARCH_ID, "Search cached Termux package index");
    private static final ScenarioDescriptor PACKAGE_DETAILS =
        new ScenarioDescriptor(PACKAGE_DETAILS_ID, "Show cached Termux package metadata");
    private static final ScenarioDescriptor PACKAGE_INDEX_REFRESH =
        new ScenarioDescriptor(PACKAGE_INDEX_REFRESH_ID, "Refresh Termux package index");
    private static final ScenarioDescriptor PACKAGE_INSTALL =
        new ScenarioDescriptor(PACKAGE_INSTALL_ID, "Install selected Termux packages");
    private static final ScenarioDescriptor PACKAGE_UPGRADE =
        new ScenarioDescriptor(PACKAGE_UPGRADE_ID, "Upgrade Termux packages");
    private static final ScenarioDescriptor PACKAGE_REMOVE =
        new ScenarioDescriptor(PACKAGE_REMOVE_ID, "Remove selected Termux packages");
    private static final ScenarioDescriptor SCRIPT_RUN_PYTHON =
        new ScenarioDescriptor(SCRIPT_RUN_PYTHON_ID, "Run selected Python script in Termux HOME");
    private static final ScenarioDescriptor SCRIPT_RUN_NODE =
        new ScenarioDescriptor(SCRIPT_RUN_NODE_ID, "Run selected Node.js script in Termux HOME");
    private static final List<ScenarioDescriptor> SCENARIOS = Collections.unmodifiableList(
        Arrays.asList(
            CONNECTION_CHECK, PACKAGE_SEARCH, PACKAGE_DETAILS,
            PACKAGE_INDEX_REFRESH, PACKAGE_INSTALL, PACKAGE_UPGRADE, PACKAGE_REMOVE,
            SCRIPT_RUN_PYTHON, SCRIPT_RUN_NODE
        )
    );

    @Override
    public List<ScenarioDescriptor> list() {
        return SCENARIOS;
    }

    @Override
    public ScenarioDescriptor findById(String scenarioId) {
        if (CONNECTION_CHECK_ID.equals(scenarioId)) return CONNECTION_CHECK;
        if (PACKAGE_SEARCH_ID.equals(scenarioId)) return PACKAGE_SEARCH;
        if (PACKAGE_DETAILS_ID.equals(scenarioId)) return PACKAGE_DETAILS;
        if (PACKAGE_INDEX_REFRESH_ID.equals(scenarioId)) return PACKAGE_INDEX_REFRESH;
        if (PACKAGE_INSTALL_ID.equals(scenarioId)) return PACKAGE_INSTALL;
        if (PACKAGE_UPGRADE_ID.equals(scenarioId)) return PACKAGE_UPGRADE;
        if (PACKAGE_REMOVE_ID.equals(scenarioId)) return PACKAGE_REMOVE;
        if (SCRIPT_RUN_PYTHON_ID.equals(scenarioId)) return SCRIPT_RUN_PYTHON;
        if (SCRIPT_RUN_NODE_ID.equals(scenarioId)) return SCRIPT_RUN_NODE;
        return null;
    }
}
