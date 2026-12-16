import type { AlgorithmInfo } from "../types";
import { sortingNames, type SortingSlug } from "./engine";

export type SortingInfo = AlgorithmInfo & { slug: SortingSlug; stable: boolean; inPlace: boolean };

/** Ordered as they're listed on the hub: simple O(n²) sorts first, then O(n log n), then non-comparison sorts. */
export const sortingAlgorithms: SortingInfo[] = [
  {
    slug: "bubble-sort",
    name: sortingNames["bubble-sort"],
    summary: "Repeatedly swaps neighbours that are out of order, so the largest values bubble to the end.",
    complexity: { best: "O(n)", average: "O(n²)", worst: "O(n²)", space: "O(1)" },
    stable: true,
    inPlace: true,
    howItWorks: [
      "Bubble sort walks through the array comparing each pair of neighbours. When the left one is bigger, it swaps them. By the end of the first pass, the largest value has been carried all the way to the last position, like a bubble rising to the surface.",
      "Each later pass does the same over a shorter range, because the tail of the array is already in place. If a whole pass makes no swaps, the array is sorted and the algorithm can stop early. That check is what gives bubble sort its O(n) best case on already-sorted input.",
    ],
    whenToUse: [
      "Teaching: it's the easiest sort to reason about and trace by hand.",
      "Checking whether a small array is already sorted, thanks to the early exit.",
      "Almost never in production: insertion sort does the same job with fewer operations.",
    ],
  },
  {
    slug: "selection-sort",
    name: sortingNames["selection-sort"],
    summary: "Finds the smallest remaining value and swaps it to the front, one position at a time.",
    complexity: { best: "O(n²)", average: "O(n²)", worst: "O(n²)", space: "O(1)" },
    stable: false,
    inPlace: true,
    howItWorks: [
      "Selection sort splits the array into a sorted part on the left and an unsorted part on the right. On each pass it scans the unsorted part to find the minimum, then swaps that minimum into the first unsorted position.",
      "It always does the same number of comparisons, about n²/2, whatever the input looks like. But it makes at most n − 1 swaps, fewer than any other simple sort. That matters when writing to memory is much more expensive than reading it.",
    ],
    whenToUse: [
      "When writes are costly (for example flash memory) and the array is small.",
      "As a stepping stone to heap sort, which is selection sort with a faster way to find the extreme value.",
      "Not when stability matters: the long-distance swap can reorder equal values.",
    ],
  },
  {
    slug: "insertion-sort",
    name: sortingNames["insertion-sort"],
    summary: "Takes each value in turn and slides it left into its place within the already-sorted prefix.",
    complexity: { best: "O(n)", average: "O(n²)", worst: "O(n²)", space: "O(1)" },
    stable: true,
    inPlace: true,
    howItWorks: [
      "Insertion sort works the way most people sort a hand of cards. The left part of the array is kept sorted. Each new value is moved left past every bigger value until it reaches its spot.",
      "On nearly-sorted data each value only moves a step or two, so the total work is close to linear. That's why fast real-world sorts such as Timsort and introsort switch to insertion sort for small or almost-sorted chunks.",
    ],
    whenToUse: [
      "Small arrays (roughly under 20–30 values), where its low overhead beats O(n log n) sorts.",
      "Data that's nearly sorted, or arriving one value at a time (online sorting).",
      "As the finishing step inside hybrid sorts.",
    ],
  },
  {
    slug: "shell-sort",
    name: sortingNames["shell-sort"],
    summary: "Insertion sort with a shrinking gap: values far out of place jump many positions at once, then a final gap-1 pass tidies up.",
    complexity: { best: "O(n log n)", average: "about O(n^1.25)", worst: "O(n²)", space: "O(1)" },
    stable: false,
    inPlace: true,
    howItWorks: [
      "Insertion sort is slow on random data because each value only moves one step per swap. Shell sort fixes that by first sorting values that are far apart. With gap 8, it insertion-sorts the chains a[0], a[8], a[16]… and a[1], a[9], a[17]…, so a small value near the end can jump 8 places in one swap.",
      "Then it halves the gap and does it again. By the time the gap is 1, it's a plain insertion sort, but the array is already nearly sorted, which is exactly the case where insertion sort is fast.",
      "How fast it is depends on the gap sequence. Halving (n/2, n/4, … 1) is the simplest and has an O(n²) worst case; sequences like Ciura's (1, 4, 10, 23, 57…) do much better in practice. Race it against insertion sort on a reversed array to see what the big jumps save.",
    ],
    whenToUse: [
      "Small to medium arrays on memory-tight systems (embedded code): no recursion and no extra memory.",
      "Understanding why hybrid sorts finish with insertion sort: it's fast once things are nearly in place.",
      "Not when you need stability: long jumps can reorder equal values.",
    ],
  },
  {
    slug: "merge-sort",
    name: sortingNames["merge-sort"],
    summary: "Splits the array in half, sorts each half, then merges the two sorted halves together.",
    complexity: { best: "O(n log n)", average: "O(n log n)", worst: "O(n log n)", space: "O(n)" },
    stable: true,
    inPlace: false,
    howItWorks: [
      "Merge sort is divide and conquer. It keeps splitting the array in half until each piece has a single value, which is trivially sorted. Then it merges neighbouring pieces back together, always taking the smaller front value from the two halves.",
      "There are log n levels of splitting, and merging each level touches all n values, so the total is O(n log n) in every case. The price is an extra buffer the size of the array. In the visualizer, the merge copies the range into that buffer and then writes values back in order.",
    ],
    whenToUse: [
      "When you need guaranteed O(n log n) time and a stable sort.",
      "Sorting linked lists, where merging needs no extra memory.",
      "External sorting: data too big for memory is sorted in chunks and then merged.",
    ],
  },
  {
    slug: "quick-sort",
    name: sortingNames["quick-sort"],
    summary: "Picks a pivot, moves smaller values to its left and larger ones to its right, then recurses on each side.",
    complexity: { best: "O(n log n)", average: "O(n log n)", worst: "O(n²)", space: "O(log n)" },
    stable: false,
    inPlace: true,
    howItWorks: [
      "Quick sort chooses a pivot (here, the last value in the range) and partitions the range: every value smaller than the pivot is swapped to the left side, and then the pivot is placed right after them. The pivot is now in its final position.",
      "It then sorts the left and right sides the same way. When pivots split ranges roughly in half, that gives O(n log n). A bad pivot every time, such as the last value of an already-sorted array, gives O(n²). Try the \"Reversed\" or \"Nearly sorted\" input to see it. Real implementations avoid this with random or median-of-three pivots.",
    ],
    whenToUse: [
      "General-purpose in-memory sorting: it's usually the fastest in practice thanks to good cache behaviour.",
      "When you can't afford merge sort's extra O(n) memory.",
      "Not when you need stability or a hard worst-case guarantee (use merge sort or heap sort).",
    ],
  },
  {
    slug: "heap-sort",
    name: sortingNames["heap-sort"],
    summary: "Builds a max-heap, then repeatedly moves the largest value to the end and repairs the heap.",
    complexity: { best: "O(n log n)", average: "O(n log n)", worst: "O(n log n)", space: "O(1)" },
    stable: false,
    inPlace: true,
    howItWorks: [
      "Heap sort first rearranges the array into a max-heap: a binary tree stored in the array where the children of position i are at 2i + 1 and 2i + 2, and every parent is at least as big as its children. The largest value is then at position 0.",
      "Next it swaps that maximum to the end of the array, shrinks the heap by one, and sifts the new top value down to restore the heap. Each sift-down costs O(log n), and it runs n times, so the total is O(n log n) in every case with no extra memory.",
    ],
    whenToUse: [
      "When you need O(n log n) worst-case time with O(1) extra memory (embedded or real-time systems).",
      "As the fallback inside introsort, which switches from quick sort to heap sort when recursion gets too deep.",
      "The heap itself is the basis of priority queues and top-k problems.",
    ],
  },
  {
    slug: "tim-sort",
    name: sortingNames["tim-sort"],
    summary: "Finds runs that are already sorted, grows short ones with insertion sort, then merges them. The sort behind Python and JavaScript.",
    complexity: { best: "O(n)", average: "O(n log n)", worst: "O(n log n)", space: "O(n)" },
    stable: true,
    inPlace: false,
    howItWorks: [
      "Real-world data is rarely random: logs are mostly in time order, a list gets a few items appended, a table was sorted by another column. Timsort is built to exploit that. It walks the array looking for runs that are already ascending (or strictly descending, which it reverses in place).",
      "Short runs are extended to a minimum length (minRun, 32–64 in real implementations, 8 here so you can see it) with insertion sort, which is very fast on small pieces. Then the runs are merged like merge sort, always stably.",
      "Real Timsort keeps the runs on a stack with balance rules, so merges stay even, and uses 'galloping' to skip ahead when one run keeps winning. This visualizer merges neighbouring runs in pairs instead; the idea is the same. On already-sorted input it finds one run and stops after n − 1 comparisons: try the Nearly sorted preset and race it against merge sort.",
    ],
    whenToUse: [
      "It's the default: Python's sorted(), Java's sort for objects, and V8's Array.prototype.sort all use Timsort.",
      "Data that's partly sorted, or sorted data with a few new items appended.",
      "Whenever you need a stable O(n log n) sort; in an interview, 'what does the language sort use?' is a good follow-up to know.",
    ],
  },
  {
    slug: "counting-sort",
    name: sortingNames["counting-sort"],
    summary: "Counts how many times each value appears, then writes every value straight into its final position without a single comparison.",
    complexity: { best: "O(n + k)", average: "O(n + k)", worst: "O(n + k)", space: "O(n + k)" },
    stable: true,
    inPlace: false,
    howItWorks: [
      "Comparison sorts can't beat O(n log n). Counting sort sidesteps that limit by never comparing values. It makes one counter per possible value (k of them, from min to max) and counts each value's occurrences in one pass.",
      "Adding the counts up from left to right turns them into positions: count[x] becomes the number of values ≤ x, which is one past where the last x belongs. Then walk the input backwards and drop each value at --count[x]. Going backwards keeps equal values in their original order, so the sort is stable.",
      "The cost is O(n + k). That's great when k is small (ages, grades, letters) and terrible when it isn't: sorting three numbers between 1 and a billion needs a billion counters.",
    ],
    whenToUse: [
      "Small integer keys with a known range: ages, exam scores, characters, digits.",
      "As the inner step of radix sort, which needs a stable sort on one digit.",
      "Interview problems like Sort Colors, H-Index and Top K Frequent (bucket by count) use the same idea.",
    ],
  },
  {
    slug: "radix-sort",
    name: sortingNames["radix-sort"],
    summary: "Sorts numbers one digit at a time, from the ones digit up, with a stable counting sort for each digit.",
    complexity: { best: "O(d·(n + b))", average: "O(d·(n + b))", worst: "O(d·(n + b))", space: "O(n + b)" },
    stable: true,
    inPlace: false,
    howItWorks: [
      "Counting sort needs a counter per possible value. Radix sort avoids that by sorting on one digit at a time, so it only ever needs 10 counters (b = 10, the base). It starts with the least significant digit: after pass 1 the values are sorted by their ones digit.",
      "Pass 2 sorts by the tens digit, and because each pass is stable, values with the same tens digit keep their order from pass 1, so they stay sorted by ones within each group. After d passes, one per digit of the largest value, the whole array is sorted.",
      "With d digits it costs O(d·(n + b)). For fixed-width keys (32-bit integers, phone numbers, dates) d is a constant, so it's linear in n.",
    ],
    whenToUse: [
      "Large arrays of fixed-width integer keys: IDs, IP addresses, timestamps.",
      "Strings of equal length (most significant digit first variants handle prefixes).",
      "Suffix arrays and other text algorithms sort with radix passes.",
    ],
  },
  {
    slug: "bucket-sort",
    name: sortingNames["bucket-sort"],
    summary: "Spreads values into buckets by range, sorts each small bucket, and reads them back in order.",
    complexity: { best: "O(n + k)", average: "O(n + k)", worst: "O(n²)", space: "O(n + k)" },
    stable: true,
    inPlace: false,
    howItWorks: [
      "Split the range of values into k equal slices, one bucket each. Every value goes into the bucket for its slice, so everything in bucket 1 is smaller than everything in bucket 2. Sort each bucket on its own (insertion sort, since buckets are small) and the buckets, read in order, are the answer.",
      "If the values are spread evenly, each bucket gets about n / k values and the whole sort is close to linear. If they all land in one bucket, it's insertion sort on the whole array: O(n²). Try the Few unique preset to see it lose its advantage.",
      "This visualizer uses √n buckets and lays each one out as a section of the array, so you can watch the values scatter and then settle.",
    ],
    whenToUse: [
      "Values spread evenly over a known range, like random floats in [0, 1).",
      "Top K Frequent Elements and Maximum Gap are bucket sort problems in disguise.",
      "External sorting and distributed sorting: each bucket can be sorted on a different machine.",
    ],
  },
];

export function getSortingInfo(slug: string) {
  return sortingAlgorithms.find((a) => a.slug === slug);
}
