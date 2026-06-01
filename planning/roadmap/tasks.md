# Production Town Roadmap Tasks

This file is the agent-pickable roadmap after bootstrap. Bootstrap owns generic repo/app setup. This file owns game behavior.

## Roadmap Rules

- Pick the lowest unblocked active task.
- Tasks in the same execution wave have no dependencies on each other and may be planned or implemented in parallel.
- Do not implement deferred features early.
- Keep simulator truth separate from React and Phaser.
- Every mechanic must create visible gameplay feedback and have a real software concept shadow.
- Gameplay behavior must match `planning/context/gameplay/mechanics-contract.md`.
- Learning text appears after play, not before it.

## Course Correction

T001-T013 and TD001-TD007 produced useful prototype infrastructure, but the active game direction is now graph-first software-system strategy.

Active gameplay direction:

- The player builds a software architecture on a 2D board.
- Components are graph nodes placed on grid cells.
- Connections are directed player-authored edges between compatible ports.
- Requests, incidents, and attackers enter from Incident Portals and traverse the player-built graph.
- Components process, buffer, validate, route, cache, observe, persist, or quarantine requests.
- Service Core Health, user trust, data integrity, and operational confidence are the protected stakes.
- Invalid architecture is blocked, warned, or explained before a wave starts.

Do not continue the fixed road/pad/range tower-defense roadmap as the active design center.

## Historical / Transitional Prototype Tasks

These tasks remain historical context and should not be used as the future design center.

| Task                                                         | Status      | Note                                      |
| ------------------------------------------------------------ | ----------- | ----------------------------------------- |
| `T001` - Define first playable content schemas               | Done        | Prototype content schemas                 |
| `T002` - Author superseded prototype content                 | Done        | Prototype level content                   |
| `T003` - Create deterministic simulator core                 | Done        | Keep deterministic boundary               |
| `T004` - Implement message lifecycle                         | Done        | Prototype lifecycle, not future core      |
| `T005` - Implement first playable commands                   | Done        | Command pattern remains useful            |
| `T006` - Add Wave 1 Opening Flow                             | Done        | Prototype wave                            |
| `T007` - Add Wave 2 Flood Wave                               | Done        | Merged to `main`; prototype pressure test |
| `T008` - Add simulator replay and boundary tests             | Superseded  | Replace with TD replay tests              |
| `T009` - Create Phaser battlefield scene                     | Done        | Renderer foundation remains useful        |
| `T010` - Connect Phaser input to simulator commands          | Done        | Input bridge remains useful               |
| `T011` - Build React HUD and run controls                    | Done        | HUD foundation remains useful             |
| `T012` - Add first playable wave recap                       | Superseded  | Replace with TD post-wave recap           |
| `T013` - Wire custom Aseprite assets and readable overlays   | Superseded  | Keep as prototype asset/render evidence   |

## Active System Graph Roadmap

Gameplay authoring details live in `planning/context/gameplay/`; behavior rules live in `planning/context/gameplay/mechanics-contract.md`; graph foundation contracts live in `planning/context/gameplay/graph-contract.md` and `planning/context/graph-task-contracts.md`.

The SG001-SG005 graph foundation must establish these outcomes in order:

- `SG001` defines the graph contracts, editor expectations, compatibility rules, warning severities, and test requirements.
- `SG002` implements graph schemas, validation, traversal, component effects, replay/hash, and simulator snapshots.
- `SG003` implements the scrollable/zoomable board, grid placement, ports, directed connection authoring, route preview, and warning HUD.
- `SG004` renders readable component nodes, port dots, directed edges, arrowheads, warnings, and request movement.
- `SG005` authors the first graph-native level: `Incident Portal -> API Gateway -> Request Processor -> Service Core`, plus HUD, balance, and browser smoke.

## Roadmap Layers

| Layer                         | Owns                                                                                                           |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------- |
| System Graph Foundation       | Graph schema, component placement, directed connections, dependency validation, traversal, warnings, previews. |
| Software Systems Roadmap      | Component ladder, threat ladder, dependency lessons, level learning arc, and software laws.                    |
| Agent Tasks                   | Implementation slices for contracts, simulator, content, Phaser readability, HUD, balance, and smoke.          |

## Graph Foundation Definition Of Done

Across `SG001`-`SG005`, the foundation is complete only when:

- There is one active graph-first roadmap and no stale planning that reads as current truth.
- Graph content contracts exist for nodes, ports, edges, objectives, threat traits, waves, and warnings.
- The deterministic simulator supports component placement, port connections, route validation, request spawning, directed-edge traversal, component effects, terminal resolution/leaks, and stable snapshots.
- Phaser supports a scrollable/zoomable grid board, component nodes, port dots, directed edges, route previews, request movement, selection, invalid-link feedback, and dependency warnings.
- React supports build/connect/select/start flow, component inspector, warning list, blocked wave-start reasons, and basic wave preview.
- The first graph-native playable level uses `Incident Portal -> API Gateway -> Request Processor -> Service Core`, with at least one meaningful component decision and one visible failure state.
- Focused tests cover schema validation, edge compatibility, route finding, cycle/fanout rejection, wave-start gating, request traversal, component effects, replay/hash stability, camera coordinate accuracy, and browser smoke.
- Old road/pad/range gameplay is historical prototype context or a temporary migration adapter, not a second active gameplay engine.

## Task Graph

| Task                                                             | Done | Depends On        | Contract                                   |
| ---------------------------------------------------------------- | ---- | ----------------- | ------------------------------------------ |
| `TD001` - Define TD content and runtime contracts                | [x]  | course correction | `planning/context/td-task-contracts.md`    |
| `TD002` - Implement enemy travel, waves, leaks, and economy      | [x]  | `TD001`           | `planning/context/td-task-contracts.md`    |
| `TD003` - Implement tower combat, queue, and routing             | [x]  | `TD002`           | `planning/context/td-task-contracts.md`    |
| `TD004` - Author first TD level content                          | [x]  | `TD001`           | `planning/context/td-task-contracts.md`    |
| `TD005` - Render TD combat readability in Phaser                 | [x]  | `TD003`, `TD004`  | `planning/context/td-task-contracts.md`    |
| `TD006` - Build TD HUD, build controls, and tooltips             | [x]  | `TD005`           | `planning/context/td-task-contracts.md`    |
| `TD007` - Add TD recap, balance, and browser smoke               | [x]  | `TD006`           | `planning/context/td-task-contracts.md`    |
| `SG001` - Define System Graph Contracts                          | [x]  | `TD007`           | `planning/context/graph-task-contracts.md` |
| `SG002` - Implement Deterministic Graph Simulator Foundation     | [ ]  | `SG001`           | `planning/context/graph-task-contracts.md` |
| `SG003` - Build Graph Board Interaction Foundation               | [ ]  | `SG002`           | `planning/context/graph-task-contracts.md` |
| `SG004` - Render Graph Readability In Phaser                     | [ ]  | `SG003`           | `planning/context/graph-task-contracts.md` |
| `SG005` - Author First Graph Level, HUD, Balance, And Smoke      | [ ]  | `SG004`           | `planning/context/graph-task-contracts.md` |

## Execution Waves

Create each branch from updated `main` after the previous wave lands. Same-wave branches should be siblings, not branches of each other.

| Wave | Done | Parallel Tasks     | Branches                                                                  |
| ---- | ---- | ------------------ | ------------------------------------------------------------------------- |
| 1    | [x]  | `TD001`            | `feat/td001-contracts`                                                    |
| 2    | [x]  | `TD002`, `TD004`   | `feat/td002-travel-leaks-economy`, `feat/td004-first-level-content`       |
| 3    | [x]  | `TD003`            | `feat/td003-tower-combat-routing`                                         |
| 4    | [x]  | `TD005`            | `feat/td005-phaser-combat-readability`                                    |
| 5    | [x]  | `TD006`            | `feat/td006-hud-build-controls`                                           |
| 6    | [x]  | `TD007`            | `feat/td007-recap-balance-smoke`                                          |
| 7    | [x]  | `SG001`            | `feat/sg001-system-graph-contracts`                                       |
| 8    | [ ]  | `SG002`            | `feat/sg002-graph-simulator-foundation`                                   |
| 9    | [ ]  | `SG003`            | `feat/sg003-graph-board-interactions`                                     |
| 10   | [ ]  | `SG004`            | `feat/sg004-graph-readability`                                            |
| 11   | [ ]  | `SG005`            | `feat/sg005-first-graph-level-hud-smoke`                                  |

## Next Graph Slice

The next roadmap slice is `SG002 - Implement Deterministic Graph Simulator Foundation`.

Default scope:

- Implement runtime graph placement, port connection, validation, traversal, and snapshots.
- Validate components, nodes, ports, edges, objectives, requests, waves, warnings, dependencies, and references.
- Gate wave start on missing routes, invalid edges, blocked dependencies, unsupported cycles, and unsupported fanout.
- Spawn requests at Incident Portals and traverse directed request-flow edges deterministically.
- Keep React and Phaser as render/input surfaces; simulator code owns graph truth.
