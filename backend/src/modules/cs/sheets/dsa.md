# DSA preparation sheet

## Complexity
- Order of growth: O(1) < O(log n) < O(n) < O(n log n) < O(n^2) < O(2^n)
- Roughly 10^8 simple operations fit in one second. n = 10^5 means you need O(n log n) or better.

## Structures
| Structure | Access | Search | Insert | Use it for |
|---|---|---|---|---|
| Array | O(1) | O(n) | O(n) | index access |
| Linked list | O(n) | O(n) | O(1) at a known node | frequent splicing |
| Hash map | - | O(1) average | O(1) average | lookup, counting |
| Balanced BST | - | O(log n) | O(log n) | ordered data |
| Heap | O(1) top | O(n) | O(log n) | top-k, scheduling |

## Patterns to recognise
- Two pointers: sorted array, pair sums, removing duplicates.
- Sliding window: longest or shortest contiguous range with a condition.
- Prefix sum: many range sum queries.
- Binary search on the answer: "minimum value such that it is possible".
- BFS: shortest path with no weights. DFS: components, cycles, topological order.
- Dynamic programming: overlapping subproblems. State the meaning of dp[i] first.

## Sorting
Merge sort: O(n log n), stable, O(n) space. Quicksort: O(n log n) average, O(n^2) worst, in place.

## Be ready to answer
1. How does a hash map handle collisions?
2. When is a linked list actually better than an array?
3. How do you detect a cycle in a linked list, and why does it work?
