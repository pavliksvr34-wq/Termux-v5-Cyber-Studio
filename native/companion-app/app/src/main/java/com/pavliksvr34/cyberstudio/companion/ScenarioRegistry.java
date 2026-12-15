package com.pavliksvr34.cyberstudio.companion;

import java.util.List;

/** Native allow-list contract. Stage 6 ships an empty registry. */
public interface ScenarioRegistry {
    List<ScenarioDescriptor> list();
    ScenarioDescriptor findById(String scenarioId);
}
