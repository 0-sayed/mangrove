# Gameplay Planning Index

This folder is the gameplay design source of truth for Production Town.

Use it to answer four questions before changing content or simulator behavior:

1. What software concept is being represented?
2. What battlefield threat creates the need for it?
3. What mechanic makes the answer visible during play?
4. Which level and wave introduce, test, or remix it?

## Files

| File                    | Owns                                                                                           | Used by                             |
| ----------------------- | ---------------------------------------------------------------------------------------------- | ----------------------------------- |
| `graph-contract.md`     | Nodes, ports, directed edges, compatibility, dependencies, route validity, traversal, warnings | Graph contracts and simulator tasks |
| `graph-editor.md`       | Camera, pan/zoom, grid placement, port drag, connection preview, selection, warning UX         | Phaser/HUD/editor tasks             |
| `mechanics-contract.md` | Graph loop, entity behavior, interaction rules, state machines, and gameplay constants         | Simulator, HUD, and renderer tasks  |
| `components.md`         | Buildable software graph nodes, ports, dependencies, effects, and failure modes                | Content and simulator tasks         |
| `threats.md`            | Request traits, pressure catalog, required counters, warning metrics, and failure results      | Content and balance tasks           |
| `levels.md`             | Graph-native level roadmap, unlock order, and per-level learning goals                         | Roadmap and content tasks           |
| `waves.md`              | Graph-native wave grammar, escalation, previews, expected graph shapes, and recap laws         | Content and balance tasks           |

## Relationship To Existing Docs

- `planning/context/game-design.md` stays the high-level vision.
- `planning/context/graph-task-contracts.md` owns active SG task acceptance contracts.
- `planning/context/td-task-contracts.md` is historical/transitional after TD007.
- `planning/context/software-components.md` is historical/transitional TD slice vocabulary; use `components.md`, `graph-contract.md`, and `mechanics-contract.md` for active graph-first component contracts.
- `planning/roadmap/tasks.md` stays the agent-pickable execution order.
- Current runtime files still describe the completed road/pad prototype until SG implementation tasks replace them.

When gameplay behavior changes, update `mechanics-contract.md` first or in the same change as runtime data and tests.

## Authoring Rules

- Every component must answer at least one threat trait or graph pressure.
- Every threat must create visible graph pressure, not only a lore label.
- Every wave must have a readable purpose, a graph shape, warning metrics, and an expected player response.
- Software terms belong in component identity, hover, inspect, recap, unlock text, and post-wave law.
- Do not add a new file for every mechanic. Add sections here until a file becomes hard to scan.
