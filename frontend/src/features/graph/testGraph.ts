import type { GraphResponse } from "../../api/types";

/** Kleiner Beispielgraph für Tests: Start → Bestellung → Backen → Ende, plus Bestellung → Ende */
export const TEST_GRAPH: GraphResponse = {
  nodes: [
    { id: "start", label: "Start", type: "start", frequency: 10, cases: 10, case_share: 1 },
    { id: "end", label: "Ende", type: "end", frequency: 10, cases: 10, case_share: 1 },
    { id: "a0", label: "Bestellung", type: "activity", frequency: 10, cases: 10, case_share: 1 },
    { id: "a1", label: "Backen", type: "activity", frequency: 4, cases: 4, case_share: 0.4 },
  ],
  edges: [
    { id: "e0", source: "start", target: "a0", frequency: 10, duration: null },
    { id: "e1", source: "a0", target: "a1", frequency: 4, duration: { mean: 600, median: 300, min: 60, max: 3600 } },
    { id: "e2", source: "a1", target: "end", frequency: 4, duration: null },
    { id: "e3", source: "a0", target: "end", frequency: 6, duration: null },
  ],
  stats: { cases: 10, events: 14, activities_total: 2, activities_shown: 2, paths_total: 4, paths_shown: 4, cases_unfiltered: 10, events_unfiltered: 14 },
};
