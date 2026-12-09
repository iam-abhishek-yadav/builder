---
title: Data Structures & Algorithms Roadmap
slug: data-structures-and-algorithms
summary: Learn DSA pattern by pattern, from complexity analysis to graphs and dynamic programming, with interactive visualizers, curated problem sheets and a plan for coding interviews in India and abroad.
featured: true
---

## Set up before you start
DSA is learned by solving problems, not by reading about them. Spend a day on setup so that from then on all your effort goes into thinking about problems.

- Pick one language and stay with it :: Python, Java or C++. Switching halfway costs weeks
  - Python is the fastest to write and read in an interview. Java is what many Indian service and enterprise companies expect. C++ is the standard for competitive programming.
  - Whichever you choose, learn its standard library containers properly: you will use them in every problem.
  - [Python: collections module](https://docs.python.org/3/library/collections.html)
  - [Java: java.util package](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/package-summary.html)
  - [C++: containers reference](https://en.cppreference.com/w/cpp/container)
- Create a practice account and a log :: One place to solve, one place to record what you learned
  - Solve on LeetCode (most Indian online assessments look similar). Keep a simple log: problem, pattern, the key insight in one sentence, date. You will revisit this log before interviews.
  - [LeetCode](https://leetcode.com/)
- Learn to read constraints :: The input size tells you which complexity you need
  - n ≤ 20 suggests exponential (subsets, backtracking). n ≤ 1,000 allows O(n²). n ≤ 100,000 needs O(n log n) or O(n). n ≤ 10⁹ means O(log n) or a formula.
  - This one habit eliminates most wrong approaches before you write any code.

## Complexity analysis
Every interviewer will ask "what is the time and space complexity?". You should be able to answer for any code you write, and explain why.

- Big-O for time :: Count how the work grows with the input, ignore constants
  - Single loop is O(n), nested loops over the same input O(n²), halving each step O(log n), sorting O(n log n).
  - [Big-O cheat sheet](https://www.bigocheatsheet.com/)
- Space complexity :: Extra memory, including the recursion stack
  - A recursive DFS on a skewed tree uses O(n) stack space even if you allocate nothing. Interviewers often check whether you know this.
- Best, average and worst case :: Why quicksort is "O(n log n)" but can be O(n²)
  - [Quick sort visualizer: pick the reversed input to see its worst case](/learn/dsa/sorting/quick-sort)
- Amortized analysis :: Why appending to a dynamic array is O(1) on average
  - Occasional expensive resizes are paid for by many cheap appends. The same idea explains hash table resizing.
- (optional) Recurrences and the master theorem :: Deriving O(n log n) for merge sort formally
  - Useful for theory exams and GATE; interviews rarely ask for the formal proof.

## Arrays, strings and hashing
The most common topic in online assessments. Most "easy" and many "medium" problems are an array scan plus a hash map.

- Arrays and strings basics :: Indexing, in-place updates, prefix sums, string building
  - Prefix sums turn "sum of any subarray" from O(n) into O(1) after O(n) setup. Learn this early; it reappears everywhere.
  - Know that strings are immutable in Python and Java, so building one character at a time in a loop can be O(n²).
- Hash maps and sets :: O(1) average lookups that turn O(n²) into O(n)
  - The classic move: "have I seen the complement of this value before?"
  - [Two Sum, step by step](/learn/dsa/arrays-hashing/two-sum)
  - [Contains Duplicate](/learn/dsa/arrays-hashing/contains-duplicate)
  - [Valid Anagram](/learn/dsa/arrays-hashing/valid-anagram)
- Grouping and counting :: Using a computed key to bucket items
  - [Group Anagrams](/learn/dsa/arrays-hashing/group-anagrams)
  - [Top K Frequent Elements (count, then keep the top k)](/learn/dsa/heaps/top-k-frequent-elements)
- Prefix and suffix products :: Precompute from both sides instead of dividing
  - [Product of Array Except Self](/learn/dsa/arrays-hashing/product-of-array-except-self)
- Running best so far :: Track a minimum, maximum or sum in one pass
  - [Best Time to Buy and Sell Stock](/learn/dsa/arrays-hashing/best-time-to-buy-and-sell-stock)
  - [Maximum Subarray (Kadane's algorithm)](/learn/dsa/arrays-hashing/maximum-subarray)
- Sets for sequence problems :: Start counting only from the beginning of a run
  - [Longest Consecutive Sequence](/learn/dsa/arrays-hashing/longest-consecutive-sequence)

## Two pointers and sliding window
When the input is sorted, or you need the best contiguous subarray or substring, think of two indices moving through the array instead of two nested loops.

- Opposite-end pointers :: Start at both ends and move inwards based on a comparison
  - [Two Sum II on a sorted array](/learn/dsa/two-pointers/two-sum-sorted)
  - [Container With Most Water](/learn/dsa/two-pointers/container-with-most-water)
- Read/write pointers :: Compact an array in place
  - [Remove Duplicates from Sorted Array](/learn/dsa/two-pointers/remove-duplicates)
  - [Move Zeroes](/learn/dsa/two-pointers/move-zeroes)
- Fixed-size sliding window :: Add the new element, drop the old one
  - [Maximum sum of a subarray of size k](/learn/dsa/two-pointers/max-sum-subarray-k)
- Variable-size sliding window :: Grow the right edge, shrink the left until the window is valid again
  - The template: expand right, update state, while the window breaks the rule shrink left, record the answer.
  - [Longest Substring Without Repeating Characters](/learn/dsa/two-pointers/longest-substring-without-repeating-characters)
  - [Minimum Window Substring](/learn/dsa/two-pointers/minimum-window-substring)
- (optional) Fast and slow pointers :: Cycle detection and finding the middle of a linked list
  - Floyd's algorithm: if a fast pointer moving two steps ever meets a slow one, there is a cycle.

## Searching and sorting
You will rarely write a sort in an interview, but you must know how they work, their trade-offs, and above all how to binary search on anything monotonic.

- Linear and binary search :: O(n) on anything versus O(log n) on sorted data
  - [Linear search visualizer](/learn/dsa/searching/linear-search)
  - [Binary search visualizer, with first/last occurrence and lower bound](/learn/dsa/searching/binary-search)
- Binary search variants :: Lower bound, upper bound, first true in a boolean range
  - Most bugs are off-by-one. Pick one template (for example lo inclusive, hi exclusive) and use it everywhere.
- Binary search on the answer :: When "can we do it with X?" gets easier as X grows
  - Classic problems: minimum capacity to ship packages in D days, Koko eating bananas, split array largest sum.
- Simple sorts :: Bubble, selection and insertion sort, and why insertion sort wins on nearly sorted data
  - [Bubble sort](/learn/dsa/sorting/bubble-sort)
  - [Selection sort](/learn/dsa/sorting/selection-sort)
  - [Insertion sort](/learn/dsa/sorting/insertion-sort)
- Divide-and-conquer sorts :: Merge sort and quick sort, stability, in-place versus extra memory
  - [Merge sort](/learn/dsa/sorting/merge-sort)
  - [Quick sort](/learn/dsa/sorting/quick-sort)
  - [Heap sort](/learn/dsa/sorting/heap-sort)
- Sorting as a first step :: Many problems become easy once the input is sorted
  - Intervals (merge overlapping intervals, meeting rooms) are the most common example: sort by start, then sweep.
- (optional) Counting and radix sort :: Linear-time sorting when the value range is small

## Linked lists, stacks and queues
Linear structures that test careful pointer handling. Stacks also unlock a whole family of "next greater element" problems.

- Linked list operations :: Insert, delete, reverse, merge, using a dummy head node
  - Reverse a linked list iteratively and recursively until you can do it without thinking. It is a building block for harder problems.
- Stacks :: Last in, first out. Matching brackets, undo, expression evaluation
  - Valid Parentheses and Min Stack are the standard first problems.
- Monotonic stack :: Keep the stack sorted to find the next greater or smaller element in O(n)
  - Daily Temperatures, Largest Rectangle in Histogram and Trapping Rain Water all use it.
- Queues and deques :: First in, first out. BFS and sliding-window maximum
  - A deque that keeps candidates in decreasing order gives the maximum of every window in O(n).
- (optional) LRU cache :: Hash map plus doubly linked list
  - A favourite at Indian product companies because it mixes data structure design with clean code.

## Recursion and backtracking
Recursion is the foundation for trees, graphs and dynamic programming. Backtracking is recursion that explores choices and undoes them.

- Think recursively :: Base case, recursive case, trust the call
  - Draw the recursion tree for small inputs. It tells you both the complexity and where repeated work happens (which is where DP comes from).
- Subsets and permutations :: Choose, explore, un-choose
  - [Subsets](/learn/dsa/backtracking/subsets)
  - [Permutations](/learn/dsa/backtracking/permutations)
- Combinations with pruning :: Stop exploring branches that cannot succeed
  - [Combination Sum](/learn/dsa/backtracking/combination-sum)
- Constraint search :: Place, check, backtrack
  - [N-Queens](/learn/dsa/backtracking/n-queens)
  - [Word Search](/learn/dsa/backtracking/word-search)
  - [Sudoku Solver](/learn/dsa/backtracking/sudoku-solver)

## Trees
Trees are the most common medium-level interview topic. Almost every tree problem is a DFS or BFS with the right return value.

- Binary tree traversals :: Preorder, inorder, postorder (DFS) and level order (BFS)
  - [Level Order Traversal](/learn/dsa/trees/binary-tree-level-order-traversal)
  - Decide what each recursive call returns (height, sum, a boolean, a pair) and most problems solve themselves.
- Binary search trees :: Left smaller, right larger, inorder is sorted
  - [Validate Binary Search Tree](/learn/dsa/trees/validate-binary-search-tree)
  - [Kth Smallest Element in a BST](/learn/dsa/trees/kth-smallest-element-in-a-bst)
  - [Delete Node in a BST](/learn/dsa/trees/delete-node-in-a-bst)
  - [Lowest Common Ancestor of a BST](/learn/dsa/trees/lowest-common-ancestor-of-a-binary-search-tree)
- Tree construction and serialization :: Build a tree from traversals, encode it to a string and back
- Tries :: Prefix trees for autocomplete and word search
  - [Implement Trie (Prefix Tree)](/learn/dsa/trees/implement-trie-prefix-tree)
- (optional) Balanced trees :: Know why AVL and red-black trees exist; you will not code them in interviews
  - Your language's TreeMap or sorted containers are built on them.

## Heaps and priority queues
Whenever a problem says "k largest", "k closest" or "next smallest so far", reach for a heap.

- Heap basics :: Insert and extract in O(log n), peek in O(1)
  - [Heap sort shows how a heap is built and drained](/learn/dsa/sorting/heap-sort)
- Top-k problems :: Keep a heap of size k instead of sorting everything
  - [Kth Largest Element in an Array](/learn/dsa/heaps/kth-largest-element-in-an-array)
  - [Top K Frequent Elements](/learn/dsa/heaps/top-k-frequent-elements)
- K-way merge :: Merge k sorted lists by always taking the smallest head
  - [Merge K Sorted Lists](/learn/dsa/heaps/merge-k-sorted-lists)
- Two heaps :: A max-heap and a min-heap to track a running median
  - [Find Median from Data Stream](/learn/dsa/heaps/find-median-from-data-stream)

## Graphs
Graphs scare people, but most interview graph problems are BFS, DFS or topological sort on a grid or an adjacency list.

- Representations :: Adjacency list, adjacency matrix, implicit grids
  - Build the adjacency list from an edge list fluently; it is the first five lines of most graph solutions.
- Depth-first and breadth-first search :: Explore everything reachable, track visited
  - [BFS visualizer on a grid](/learn/dsa/pathfinding/bfs)
  - [DFS visualizer on a grid](/learn/dsa/pathfinding/dfs)
- Grid graphs :: Flood fill and multi-source BFS
  - [Number of Islands](/learn/dsa/grid-graphs/number-of-islands)
  - [Rotting Oranges (multi-source BFS)](/learn/dsa/grid-graphs/rotting-oranges)
  - [01 Matrix](/learn/dsa/grid-graphs/01-matrix)
  - [Pacific Atlantic Water Flow](/learn/dsa/grid-graphs/pacific-atlantic-water-flow)
- Connected components and union-find :: Group nodes, detect cycles in undirected graphs
  - [Number of Connected Components](/learn/dsa/graphs/number-of-connected-components)
  - Union-find with path compression and union by rank is nearly O(1) per operation.
- Topological sort :: Order tasks with dependencies, detect cycles in directed graphs
  - [Course Schedule](/learn/dsa/graphs/course-schedule)
- Shortest paths :: BFS for unweighted graphs, Dijkstra for non-negative weights
  - [Dijkstra visualizer](/learn/dsa/pathfinding/dijkstra)
  - [Network Delay Time](/learn/dsa/graphs/network-delay-time)
  - [Minimum Weight Cycle](/learn/dsa/graphs/minimum-weight-cycle)
  - [Word Ladder (BFS on an implicit graph)](/learn/dsa/graphs/word-ladder)
- (optional) Heuristic search :: A* and greedy best-first, as used in maps and games
  - [A* visualizer](/learn/dsa/pathfinding/a-star)
  - [Bidirectional BFS](/learn/dsa/pathfinding/bidirectional-bfs)
- (optional) Minimum spanning trees :: Prim's and Kruskal's
  - [Prim's algorithm on a weighted graph](/learn/dsa/graphs/prims)
  - [Kruskal's algorithm on a weighted graph](/learn/dsa/graphs/kruskals)
  - [Prim's algorithm building a maze](/learn/dsa/maze-generation/prims)
  - [Kruskal's algorithm building a maze](/learn/dsa/maze-generation/kruskals)
- (optional) Bellman-Ford and Floyd-Warshall :: Negative weights and all-pairs shortest paths
  - [CP-Algorithms: graph algorithms](https://cp-algorithms.com/)

## Dynamic programming
DP is recursion plus memory. Start from a brute-force recursion, notice repeated subproblems, cache them, then turn it into a table if you need to.

- From recursion to memoization :: Same recursion, plus a cache
  - [Climbing Stairs: watch plain recursion race the DP version](/learn/dsa/dynamic-programming/climbing-stairs)
- 1D DP :: The answer for i depends on a few earlier answers
  - House Robber, Decode Ways and Word Break follow the same shape.
- Unbounded and 0/1 knapsack :: Choose items under a capacity
  - [Coin Change](/learn/dsa/dynamic-programming/coin-change)
  - [0/1 Knapsack](/learn/dsa/dynamic-programming/knapsack)
- 2D DP on two strings :: Compare prefixes of two sequences
  - [Longest Common Subsequence](/learn/dsa/dynamic-programming/longest-common-subsequence)
  - [Edit Distance](/learn/dsa/dynamic-programming/edit-distance)
- Grid DP :: Unique paths, minimum path sum
- (optional) Interval, tree and bitmask DP :: For advanced rounds and competitive programming
  - [USACO Guide: dynamic programming](https://usaco.guide/gold/intro-dp)

## Greedy, intervals and bit tricks
Smaller topics that show up regularly in online assessments.

- Greedy choices :: Take the locally best option, and be able to argue why it is safe
  - Jump Game, Gas Station and task scheduling. If you cannot argue it, try DP instead.
- Intervals :: Sort by start, then merge or count overlaps
  - Merge Intervals, Insert Interval, Meeting Rooms II (with a min-heap of end times).
- Bit manipulation :: XOR tricks, checking and setting bits, counting bits
  - Single Number (XOR cancels pairs) and Counting Bits are the usual starters.
- (optional) Math for coding rounds :: GCD, modular arithmetic, fast power, sieve of Eratosthenes
  - Common in Indian online assessments that ask for answers modulo 10⁹+7.

## Practice with a system
Doing 500 random problems is less useful than doing 150 well-chosen ones twice. Work through a curated sheet, then revisit what you got wrong.

- Work through a curated sheet :: Blind 75 first, Grind 75 for a time-boxed plan
  - [Blind 75 sheet with progress tracking](/practice/blind-75)
  - [Grind 75 sheet](/practice/grind-75)
- Solve in a fixed routine :: Read, examples, brute force, optimise, code, test, analyse
  - Give yourself 20 to 30 minutes before reading a hint. When you read a solution, close it and rewrite it from memory the next day.
- Revisit on a schedule :: Re-solve each mistake after 3 days and again after 2 weeks
  - Your problem log from the first stage is the input. Spaced repetition beats volume.
- Do timed mock assessments :: Two problems in 60 to 90 minutes, as in real online tests
  - Practise on unseen problems under a timer at least once a week in the last month before applying.
- (optional) Contests :: Weekly LeetCode or Codeforces contests build speed under pressure
  - [Codeforces](https://codeforces.com/)

## Clear the coding interview
DSA is the gate at almost every Indian product company and at every level. Machine coding, low-level design and system design are added as seniority grows.

- Know the typical loop :: Online assessment, 2 to 3 DSA rounds, then design and hiring manager rounds
  - Online assessments usually have 2 to 3 problems (often one medium and one medium-hard) on HackerRank-style platforms with hidden test cases.
  - Many product companies (Flipkart, PhonePe, Razorpay, Swiggy and others) add a machine coding round, often as an elimination round for SDE-2 and above.
- Think out loud :: Interviewers grade your process, not only the final code
  - State the brute force and its complexity first, then improve it. Ask clarifying questions about input size, duplicates, negative numbers and empty input.
- Test your own code :: Walk through an example and an edge case before saying "done"
  - Common edge cases: empty input, a single element, all duplicates, negative values, integer overflow.
- Prepare for AI-assisted rounds :: Some companies (Meta, Google pilots) now allow an AI assistant in one coding round
  - You are judged on how you direct, check and fix the AI's code. You still need to understand every line, so the fundamentals above matter as much as before.
- Go further :: Backend, frontend or system design next, depending on your target role
  - [System Design roadmap](/roadmaps/system-design)
  - [Backend Developer roadmap](/roadmaps/backend-developer)
  - [Frontend Developer roadmap](/roadmaps/frontend-developer)
- Apply :: Find roles that match your stack
  - [Browse software jobs](/jobs)
