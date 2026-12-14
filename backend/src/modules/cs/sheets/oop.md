# OOP preparation sheet

## Four pillars
- Encapsulation: keep state private; expose behaviour.
- Abstraction: show what an object does, hide how.
- Inheritance: "is-a" reuse. Prefer composition ("has-a") when unsure.
- Polymorphism: compile time (overloading) and run time (overriding via virtual dispatch).

## Abstract class vs interface
An abstract class can hold state and partial implementation. An interface describes a capability;
a class can implement many.

## SOLID
- S: one reason to change.
- O: open for extension, closed for modification.
- L: a subtype must work wherever the base type is expected.
- I: small, focused interfaces.
- D: depend on abstractions, not concrete classes.

## Patterns asked often
- Singleton: one shared instance. Harder to test.
- Factory: creation logic in one place.
- Observer: subscribers are notified of changes.
- Strategy: swap algorithms behind one interface.

## Be ready to answer
1. Overloading vs overriding, with an example.
2. Why can composition be safer than inheritance?
3. Where did you apply one of these in your own project?
