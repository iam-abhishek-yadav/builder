/**
 * Explainers with a "Predict the next step" mode, keyed like question targets, and the skill a
 * prediction counts toward. Client-safe and tiny: the review page imports it.
 */
export const predictExplainers: Record<string, { title: string; skill: string }> = {
  "how-it-works/javascript-event-loop": { title: "JavaScript event loop", skill: "Event loop" },
  "dsa/sorting/bubble-sort": { title: "Bubble Sort", skill: "Sorting" },
  "dsa/sorting/selection-sort": { title: "Selection Sort", skill: "Sorting" },
  "dsa/sorting/insertion-sort": { title: "Insertion Sort", skill: "Sorting" },
  "dsa/sorting/merge-sort": { title: "Merge Sort", skill: "Sorting" },
  "dsa/sorting/quick-sort": { title: "Quick Sort", skill: "Sorting" },
  "dsa/sorting/heap-sort": { title: "Heap Sort", skill: "Sorting" },
};
