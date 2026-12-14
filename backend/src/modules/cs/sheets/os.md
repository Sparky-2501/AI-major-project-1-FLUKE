# Operating systems preparation sheet

## Process vs thread
A process has its own address space. Threads share it but have their own stack and registers,
so switching is cheaper and communication easier, at the risk of races.

## Scheduling
FCFS (convoy effect), SJF (best average wait, needs burst estimates), Round robin (time quantum),
Priority (starvation; fixed with ageing).

## Synchronisation
- Mutex: has an owner. Semaphore: a counter of permits.
- Race condition: result depends on timing.

## Deadlock
Needs all four: mutual exclusion, hold and wait, no preemption, circular wait.
Prevent it by breaking one, for example by always locking in a fixed order.

## Memory
Paging removes external fragmentation. The TLB caches address translations.
A page fault loads a page from disk. Thrashing is constant paging.
Replacement: FIFO (Belady's anomaly), LRU, Optimal (theoretical).

## Be ready to answer
1. What happens during a context switch?
2. How is Node.js single threaded yet able to handle many requests?
3. User mode vs kernel mode.
