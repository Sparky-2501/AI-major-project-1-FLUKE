/** Hand-written starter questions so CS exams work before any model is connected. */
const q = (topic, level, text, options, answerIndex, explanation) => ({
  kind: 'cs', topic, level, text, options, answerIndex, explanation,
});

export const seedQuestions = [
  // DSA
  q('dsa', 'easy', 'What is the worst-case time complexity of binary search on a sorted array of n elements?', ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'], 1, 'The search range halves each step.'),
  q('dsa', 'easy', 'Which data structure removes elements in first-in, first-out order?', ['Stack', 'Queue', 'Binary heap', 'Hash set'], 1, 'A queue removes the oldest element first.'),
  q('dsa', 'easy', 'What is the time complexity of reading an array element by its index?', ['O(1)', 'O(log n)', 'O(n)', 'O(n^2)'], 0, 'The address is computed directly.'),
  q('dsa', 'medium', 'What is the worst-case time complexity of quicksort?', ['O(n)', 'O(n log n)', 'O(n^2)', 'O(log n)'], 2, 'Consistently bad pivots give partitions of size n-1.'),
  q('dsa', 'medium', 'Which traversal of a binary search tree visits keys in ascending order?', ['Preorder', 'Inorder', 'Postorder', 'Level order'], 1, 'Left, node, right yields sorted order.'),
  q('dsa', 'medium', 'Which algorithm finds shortest paths from one source in an unweighted graph in linear time?', ['Depth-first search', 'Breadth-first search', 'Kruskal', 'Floyd-Warshall'], 1, 'BFS explores in order of edge distance, O(V+E).'),
  q('dsa', 'hard', 'What is the time complexity of building a binary heap from n unordered elements with bottom-up heapify?', ['O(log n)', 'O(n)', 'O(n log n)', 'O(n^2)'], 1, 'Most nodes are near the leaves and sift down very little.'),
  q('dsa', 'hard', 'Dijkstra\'s algorithm can give wrong results when the graph has:', ['Cycles', 'Negative edge weights', 'More than one component', 'Parallel edges'], 1, 'A finalised distance could later be improved by a negative edge.'),
  // OOP
  q('oop', 'easy', 'Hiding internal state and exposing it only through methods is called:', ['Inheritance', 'Encapsulation', 'Polymorphism', 'Overloading'], 1, 'Encapsulation controls access to state.'),
  q('oop', 'easy', 'Having several methods with the same name but different parameter lists is:', ['Overriding', 'Overloading', 'Abstraction', 'Composition'], 1, 'Overloading is resolved from the argument types.'),
  q('oop', 'easy', 'A "has-a" relationship between classes is usually modelled with:', ['Inheritance', 'Composition', 'Overriding', 'Casting'], 1, 'One object holds a reference to another.'),
  q('oop', 'medium', 'Which mechanism lets a base-class reference call a subclass implementation at run time?', ['Method overloading', 'Dynamic dispatch', 'Static binding', 'Encapsulation'], 1, 'The method is chosen from the actual object type.'),
  q('oop', 'medium', 'The Liskov Substitution Principle states that:', ['A class should have one reason to change', 'Subtypes must be usable wherever their base type is expected', 'Depend on concrete classes', 'Interfaces should be as large as possible'], 1, 'Substituting a subtype must not break correctness.'),
  q('oop', 'medium', 'In C++, why declare a base class destructor virtual?', ['To make construction faster', 'So deleting through a base pointer runs the derived destructor', 'To prevent inheritance', 'To make the class abstract automatically'], 1, 'Otherwise the behaviour is undefined.'),
  q('oop', 'hard', 'Which design pattern lets an algorithm be swapped at run time behind a common interface?', ['Singleton', 'Strategy', 'Facade', 'Prototype'], 1, 'Strategy encapsulates interchangeable algorithms.'),
  q('oop', 'hard', 'The "diamond problem" arises from:', ['Deep recursion', 'Multiple inheritance of a common base through two paths', 'Circular object references', 'Method overloading'], 1, 'It is ambiguous which copy of the base member is meant.'),
  // DBMS
  q('dbms', 'easy', 'Which key uniquely identifies each row and cannot be NULL?', ['Foreign key', 'Primary key', 'Composite index', 'Candidate attribute'], 1, 'A primary key is unique and not null.'),
  q('dbms', 'easy', 'Which SQL clause filters groups after aggregation?', ['WHERE', 'HAVING', 'ORDER BY', 'DISTINCT'], 1, 'WHERE filters rows; HAVING filters groups.'),
  q('dbms', 'easy', 'In ACID, what does "A" stand for?', ['Availability', 'Atomicity', 'Accuracy', 'Authorization'], 1, 'A transaction happens completely or not at all.'),
  q('dbms', 'medium', 'Second normal form removes which kind of dependency?', ['Transitive', 'Partial dependency on part of a composite key', 'Multivalued', 'Join'], 1, '2NF removes partial dependencies; 3NF addresses transitive ones.'),
  q('dbms', 'medium', 'Which index type is generally best for range queries?', ['Hash index', 'B+ tree index', 'No index', 'Bitmap on a unique column'], 1, 'B+ tree leaves are linked in key order.'),
  q('dbms', 'medium', 'A LEFT JOIN returns:', ['Only matching rows', 'All left rows, with NULLs where the right has no match', 'All right rows only', 'The Cartesian product'], 1, 'Every left row is preserved.'),
  q('dbms', 'hard', 'In the SQL standard, which is the weakest isolation level that prevents non-repeatable reads?', ['Read uncommitted', 'Read committed', 'Repeatable read', 'Serializable'], 2, 'Read committed still allows them.'),
  q('dbms', 'hard', 'Strict two-phase locking:', ['Prevents all deadlocks', 'Holds exclusive locks until the transaction commits or aborts', 'Releases each lock right after use', 'Needs no lock manager'], 1, 'This avoids cascading aborts; deadlocks are still possible.'),
  // OS
  q('os', 'easy', 'Threads of the same process share:', ['Their stacks', 'The address space', 'Their program counters', 'Their registers'], 1, 'Each thread has its own stack and registers but shares memory.'),
  q('os', 'easy', 'Which scheduling algorithm uses a fixed time quantum?', ['FCFS', 'Round robin', 'Shortest job first', 'Priority without preemption'], 1, 'Round robin preempts after each quantum.'),
  q('os', 'easy', 'Virtual memory mainly allows:', ['Faster CPU clocks', 'Programs to use more address space than the physical RAM', 'Removal of the file system', 'Programs to share registers'], 1, 'Pages can live on disk until needed.'),
  q('os', 'medium', 'Which is NOT one of the four necessary conditions for deadlock?', ['Mutual exclusion', 'Hold and wait', 'Preemption', 'Circular wait'], 2, 'The condition is NO preemption.'),
  q('os', 'medium', 'Thrashing means the system:', ['Spends most of its time paging instead of executing', 'Has too few processes', 'Has a corrupted disk', 'Is idle waiting for users'], 0, 'Working sets do not fit in memory.'),
  q('os', 'medium', 'A mutex differs from a counting semaphore mainly because a mutex:', ['Can be held by many threads', 'Has an owner that must release it', 'Cannot block', 'Is only for processes'], 1, 'Mutexes have ownership.'),
  q('os', 'hard', 'Which page replacement algorithm can suffer Belady\'s anomaly?', ['Optimal', 'LRU', 'FIFO', 'All stack algorithms'], 2, 'With FIFO, more frames can cause more faults.'),
  q('os', 'hard', 'The translation lookaside buffer (TLB) caches:', ['Disk blocks', 'Recent virtual-to-physical page translations', 'Instruction results', 'File metadata'], 1, 'It avoids a page table walk on a hit.'),
  // CN
  q('cn', 'easy', 'Which protocol provides reliable, ordered delivery?', ['UDP', 'TCP', 'IP', 'ARP'], 1, 'TCP uses sequence numbers, acknowledgements and retransmission.'),
  q('cn', 'easy', 'DNS is mainly used to:', ['Encrypt traffic', 'Translate domain names to IP addresses', 'Assign MAC addresses', 'Route packets between networks'], 1, 'It is the naming system of the internet.'),
  q('cn', 'easy', 'What is the default port for HTTPS?', ['80', '21', '443', '25'], 2, 'HTTPS uses 443.'),
  q('cn', 'medium', 'The TCP three-way handshake order is:', ['SYN, ACK, FIN', 'SYN, SYN-ACK, ACK', 'ACK, SYN, SYN-ACK', 'SYN, FIN, ACK'], 1, 'Both sides synchronise sequence numbers.'),
  q('cn', 'medium', 'How many usable host addresses does an IPv4 /26 subnet normally have?', ['62', '64', '30', '126'], 0, '2^6 = 64, minus network and broadcast.'),
  q('cn', 'medium', 'ARP resolves:', ['Domain name to IP address', 'IPv4 address to MAC address', 'Port to process', 'URL to file path'], 1, 'It works on the local link.'),
  q('cn', 'hard', 'In TCP congestion control, during slow start the congestion window:', ['Stays constant', 'Grows by one segment per round trip', 'Roughly doubles every round trip', 'Halves every round trip'], 2, 'Growth is exponential until the threshold.'),
  q('cn', 'hard', 'Which status code means the client is authenticated but not allowed to access the resource?', ['401', '403', '404', '409'], 1, '401 means authentication is missing or invalid; 403 means forbidden.'),
  // React
  q('react', 'easy', 'Which hook adds local state to a function component?', ['useRef', 'useState', 'useMemo', 'useContext'], 1, 'useState returns the current value and a setter.'),
  q('react', 'easy', 'What lets React track items in a rendered list?', ['A unique key prop among siblings', 'An id attribute', 'A class name', 'A ref on every item'], 0, 'Stable keys identify which item changed, moved or was removed.'),
  q('react', 'medium', 'When does useEffect with an empty dependency array [] run?', ['After every render', 'Only after the first render', 'Before every render', 'Only when props change'], 1, 'With no dependencies it runs once after mount.'),
  q('react', 'medium', 'Why should state never be mutated directly?', ['It is slower to type', 'React may not detect the change and skip re-rendering', 'It throws a syntax error', 'It deletes the component'], 1, 'React compares references, so a mutated object looks unchanged.'),
  q('react', 'hard', 'In React 18 with createRoot, two setState calls inside a setTimeout callback cause:', ['One batched re-render', 'Two re-renders', 'An error', 'No re-render'], 0, 'React 18 batches updates automatically, including in timeouts and promises.'),
  q('react', 'hard', 'What commonly causes a stale closure inside useEffect?', ['Leaving a used value out of the dependency array', 'Using too many hooks', 'Calling hooks in the same order', 'Giving list items keys'], 0, 'The effect keeps the values from the render it was created in.'),
  // JavaScript
  q('js', 'easy', 'What does typeof null return?', ['"null"', '"object"', '"undefined"', '"number"'], 1, 'A long-standing quirk of the language.'),
  q('js', 'easy', 'Which keyword declares a block-scoped variable that can be reassigned?', ['var', 'let', 'const', 'function'], 1, 'const cannot be reassigned and var is function-scoped.'),
  q('js', 'medium', 'What is a closure?', ['A function that remembers variables from the scope where it was created', 'A function with no parameters', 'A function that returns nothing', 'A way to end a loop'], 0, 'The inner function keeps access to the outer variables.'),
  q('js', 'medium', 'What does Promise.all do if one promise rejects?', ['Rejects right away with that reason', 'Waits for all and resolves', 'Ignores the rejection', 'Retries the promise'], 0, 'Use Promise.allSettled to wait for every result.'),
  q('js', 'hard', 'What is logged? console.log(1); setTimeout(() => console.log(2), 0); Promise.resolve().then(() => console.log(3)); console.log(4);', ['1, 4, 3, 2', '1, 2, 3, 4', '1, 3, 4, 2', '1, 4, 2, 3'], 0, 'Synchronous code first, then the microtask (promise), then the timer callback.'),
  q('js', 'hard', 'In non-strict mode in a browser, what is this inside a regular function called without an object?', ['The global object', 'undefined', 'null', 'The function itself'], 0, 'In strict mode it would be undefined.'),
];
