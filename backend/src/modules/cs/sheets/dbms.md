# DBMS preparation sheet

## Keys
Super key, candidate key (minimal), primary key (chosen candidate), foreign key (references another table).

## Normalisation
- 1NF: atomic values.
- 2NF: no partial dependency on part of a composite key.
- 3NF: no transitive dependency between non-key columns.
- BCNF: every determinant is a super key.

## Transactions (ACID)
Atomicity, Consistency, Isolation, Durability.

| Isolation level | Dirty read | Non-repeatable read | Phantom |
|---|---|---|---|
| Read uncommitted | possible | possible | possible |
| Read committed | no | possible | possible |
| Repeatable read | no | no | possible |
| Serializable | no | no | no |

## Indexing
B+ trees support equality and range queries. Indexes speed reads but slow writes.
For a compound index, the leftmost prefix rule applies.

## SQL vs MongoDB
Choose SQL for relations and multi-row integrity. Choose documents when data is read together and the shape varies.

## Be ready to answer
1. WHERE vs HAVING.
2. DELETE vs TRUNCATE vs DROP.
3. Write a query for the second highest salary.
