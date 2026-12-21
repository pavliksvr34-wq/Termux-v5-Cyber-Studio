package com.pavliksvr34.cyberstudio.companion;

import java.util.List;

/** Native allow-list contract for fixed, typed actions. */
public interface ScenarioRegistry {
    List<ScenarioDescriptor> list();
    ScenarioDescriptor findById(String scenarioId);
}
