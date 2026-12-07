import type { VariantInfo } from "../../api/types";

/** Beispielvarianten für Tests */
export const VARIANTS: VariantInfo[] = [
  { id: "v1", rank: 1, activities: ["Bestellung", "Backen", "Lieferung"], cases: 6, share: 0.6, cumulative_share: 0.6, mean_duration: 3600, median_duration: 3000 },
  { id: "v2", rank: 2, activities: ["Bestellung", "Lieferung"], cases: 3, share: 0.3, cumulative_share: 0.9, mean_duration: 1800, median_duration: 1800 },
  { id: "v3", rank: 3, activities: ["Bestellung", "Backen", "Backen", "Lieferung"], cases: 1, share: 0.1, cumulative_share: 1, mean_duration: 7200, median_duration: 7200 },
];
