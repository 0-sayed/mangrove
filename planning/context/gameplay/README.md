# Gameplay Planning Index

This folder is the gameplay design source of truth for Production Town.

Use it to answer four questions before changing content or simulator behavior:

1. What software concept is being represented?
2. What battlefield threat creates the need for it?
3. What mechanic makes the answer visible during play?
4. Which level and wave introduce, test, or remix it?

## Files

| File                    | Owns                                                                                        | Does not own                       |
| ----------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------- |
| `mechanics-contract.md` | Entity behavior, interaction rules, target priority, state machines, and gameplay constants | Exact implementation details       |
| `components.md`         | Buildable software defenses, verbs, counters, and visual behavior                           | Runtime schema details             |
| `threats.md`            | Enemy and pressure catalog, what each threat punishes, and expected answers                 | Exact wave scripts                 |
| `levels.md`             | Level roadmap, unlock order, and per-level learning goals                                   | Agent task ordering                |
| `waves.md`              | Wave-by-wave scripts, escalation, previews, and recap laws                                  | Simulator implementation contracts |

## Relationship To Existing Docs

- `planning/context/game-design.md` stays the high-level vision.
- `planning/context/td-task-contracts.md` stays the implementation acceptance contract.
- `planning/roadmap/tasks.md` stays the agent-pickable execution order.
- `src/content/bootstrap-level.ts` exports the active level.
- `src/content/traffic-surge-level.ts` and `src/content/software-components.ts` are the runtime data source for the current playable slice.

When gameplay behavior changes, update `mechanics-contract.md` first or in the same change as runtime data and tests.

## Authoring Rules

- Every component must answer at least one threat.
- Every threat must create a visible pressure, not only a lore label.
- Every wave must have a readable purpose, a pressure shape, and an expected player response.
- Software terms belong in hover, inspect, recap, unlock text, or post-wave law. During waves, use tower-defense nouns first.
- Do not add a new file for every mechanic. Add sections here until a file becomes hard to scan.
