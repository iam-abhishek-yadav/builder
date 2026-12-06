import type { AlgorithmInfo } from "../types";
import { searchingNames, type SearchingSlug } from "./engine";

export type SearchingInfo = AlgorithmInfo & { slug: SearchingSlug; needsSorted: boolean };

export const searchingAlgorithms: SearchingInfo[] = [
  {
    slug: "linear-search",
    name: searchingNames["linear-search"],
    summary: "Checks every value one by one until it finds the target or runs out of values.",
    complexity: { best: "O(1)", average: "O(n)", worst: "O(n)", space: "O(1)" },
    needsSorted: false,
    howItWorks: [
      "Linear search starts at one end of the array and compares each value with the target. The moment it finds a match it stops and returns that index. If it reaches the other end without a match, the target isn't there and it returns -1.",
      "It's the only search here that works on unsorted data, because it makes no assumptions about where values are. The cost is that, on average, it looks at half the array, and when the target is missing it looks at every value. Switch the array to \"Unsorted\" to see that it still works, then race it against binary search on sorted data to see the price.",
    ],
    whenToUse: [
      "Small or unsorted arrays, where sorting first would cost more than just scanning.",
      "Searching once: sorting costs O(n log n), so it only pays off if you'll search many times.",
      "Linked lists and streams, where you can't jump straight to the middle.",
    ],
  },
  {
    slug: "binary-search",
    name: searchingNames["binary-search"],
    summary: "Halves a sorted array at every step by checking the middle and throwing away the half that can't hold the target.",
    complexity: { best: "O(1)", average: "O(log n)", worst: "O(log n)", space: "O(1)" },
    needsSorted: true,
    howItWorks: [
      "Binary search keeps two pointers, lo and hi, around the part of the array where the target could still be. It looks at the middle value: if that's the target, it's done. If the middle value is too small, the target can only be to its right, so lo jumps past mid. If it's too big, hi jumps before mid.",
      "Every check throws away half of what's left, so 1,000 values need at most 10 checks and a million need about 20. That's O(log n). The catch is that the array must be sorted, otherwise throwing away a half could throw away the target.",
      "Interviews rarely ask for the plain version. They ask for variants: the first or last position of a repeated value, or the lower bound (the first value ≥ the target, which is also where you'd insert it). Use \"What to find\" to step through each one: the loop is the same, and only what happens on a match changes.",
    ],
    whenToUse: [
      "Any sorted array or list you search more than once.",
      "Finding boundaries: the first or last occurrence, the insert position, or counting a value's occurrences (last − first + 1).",
      "\"Binary search on the answer\": when a yes/no question flips from no to yes at some point (e.g. the smallest capacity that ships everything in D days), binary-search that point.",
    ],
  },
];

export function getSearchingInfo(slug: string) {
  return searchingAlgorithms.find((a) => a.slug === slug);
}
