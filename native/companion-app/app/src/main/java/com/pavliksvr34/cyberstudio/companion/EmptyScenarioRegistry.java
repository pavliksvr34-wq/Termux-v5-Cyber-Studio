package com.pavliksvr34.cyberstudio.companion;

import java.util.Collections;
import java.util.List;

/** Deliberately contains no runnable scenarios. */
public final class EmptyScenarioRegistry implements ScenarioRegistry {

    @Override
    public List<ScenarioDescriptor> list() {
        return Collections.emptyList();
    }

    @Override
    public ScenarioDescriptor findById(String scenarioId) {
        return null;
    }
}
