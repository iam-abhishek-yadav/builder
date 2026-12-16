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
  {
    slug: "jump-search",
    name: searchingNames["jump-search"],
    summary: "Jumps through a sorted array in blocks of √n, then scans the one block that can hold the target.",
    complexity: { best: "O(1)", average: "O(√n)", worst: "O(√n)", space: "O(1)" },
    needsSorted: true,
    howItWorks: [
      "Split the sorted array into blocks of about √n values. Check only the last value of each block. While it's smaller than the target, the whole block is too small, so jump to the next one. The first block whose last value is ≥ the target is the only place the target can be.",
      "Then scan that block from the left. That's at most √n jumps plus √n scans, so O(√n): between linear search's O(n) and binary search's O(log n).",
      "Why use it? Jump search only ever moves forward, and only jumps back once. On storage where going backwards is expensive (tape, some linked or streamed data), that matters more than the number of checks. Race it against binary search to see the price everywhere else.",
    ],
    whenToUse: [
      "Sorted data where stepping backwards is costly, or where jumps are cheap but random access isn't.",
      "As an interview warm-up: why is √n the best block size? (It balances the jumps against the scan.)",
      "In normal RAM, binary search wins: prefer it.",
    ],
  },
  {
    slug: "interpolation-search",
    name: searchingNames["interpolation-search"],
    summary: "Guesses where the target sits from the values at the ends, like opening a phone book near the right letter.",
    complexity: { best: "O(1)", average: "O(log log n)", worst: "O(n)", space: "O(1)" },
    needsSorted: true,
    howItWorks: [
      "Binary search always probes the middle. But if you're looking for 'Smith' in a phone book, you don't open it at 'M'. Interpolation search estimates the position from the values: if the target is 80% of the way from a[lo] to a[hi], probe 80% of the way from lo to hi.",
      "On evenly spread values that guess lands very close, and the expected number of probes is O(log log n): about 5 for a billion values.",
      "On skewed data the guess can be badly wrong, and in the worst case it moves one position per probe: O(n). Try a target at the edge of a cluster to see it crawl.",
    ],
    whenToUse: [
      "Large sorted arrays of evenly spread numbers: IDs, timestamps at a steady rate, uniform random keys.",
      "Not for skewed or clustered data, where binary search's guaranteed O(log n) is safer.",
      "The same 'estimate, then correct' idea appears in learned indexes in databases.",
    ],
  },
  {
    slug: "exponential-search",
    name: searchingNames["exponential-search"],
    summary: "Doubles an index (1, 2, 4, 8…) until it passes the target, then binary-searches that last range.",
    complexity: { best: "O(1)", average: "O(log i)", worst: "O(log n)", space: "O(1)" },
    needsSorted: true,
    howItWorks: [
      "Check index 1, then 2, 4, 8, 16, doubling until the value there is at least the target (or you run off the end). If the target is at index i, that takes about log i doublings, and the target is now between bound / 2 and bound.",
      "Finish with a binary search over that range, which also has about i values, so another log i checks. The total is O(log i), where i is the target's position, not the array's length.",
      "That makes it the right tool when the array is huge or has no known end (an unbounded or infinite sorted list), or when the target is likely near the front.",
    ],
    whenToUse: [
      "Search in a Sorted Array of Unknown Size (LeetCode 702) is exactly this.",
      "Unbounded or streamed sorted data, where you can't compute a middle.",
      "When targets are usually near the start: it beats binary search there.",
    ],
  },
  {
    slug: "ternary-search",
    name: searchingNames["ternary-search"],
    summary: "Splits the range into three with two probes and keeps the third that can hold the target.",
    complexity: { best: "O(1)", average: "O(log n)", worst: "O(log n)", space: "O(1)" },
    needsSorted: true,
    howItWorks: [
      "Pick two probes, m1 and m2, that cut the range into thirds. Compare the target with both: it's in the first third, the last third, or the middle one. Each round keeps a third of the range, so there are about log₃ n rounds.",
      "That sounds better than binary search's log₂ n, but every round makes two checks instead of one: 2 log₃ n ≈ 1.26 log₂ n. On a sorted array it always does more work. Race the two to see it.",
      "Where ternary search earns its place is on unimodal functions: something that goes up and then down (or the other way). Comparing f(m1) with f(m2) tells you which third can't hold the peak, so you can find a maximum without a derivative.",
    ],
    whenToUse: [
      "Finding the peak or valley of a unimodal function: best price, minimum distance, optimal angle.",
      "Competitive programming problems on convex functions.",
      "Not for plain lookups in a sorted array: binary search does fewer checks.",
    ],
  },
];

export function getSearchingInfo(slug: string) {
  return searchingAlgorithms.find((a) => a.slug === slug);
}
