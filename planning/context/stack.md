# Production Town Stack

## Verdict

Keep the browser-first architecture:

- React + Vite + TypeScript for the app shell.
- Phaser 3 for the 2D battlefield.
- A pure TypeScript simulator for deterministic game rules.
- Runtime schemas for authored content.
- Vitest and browser smoke tests for confidence.
- Repo-owned pixel assets generated through the Aseprite pipeline.

Do not add a real backend, Tiled map authoring, multiplayer, accounts, or a custom game engine in v0.

## Architecture Boundary

Default data flow:

```txt
React UI
  sends player commands
        |
        v
Pure TypeScript simulator
  updates deterministic game state
        |
        v
React HUD + Phaser battlefield
  render snapshots and events
```

The simulator decides what happened. React and Phaser show what happened.

Simulator rules:

- No React imports.
- No Phaser imports.
- No browser APIs.
- No timers.
- No `Math.random` or `Date.now` in gameplay logic.
- Deterministic command inputs.
- Stable state hashing for replay tests.

## Runtime Vocabulary

The active runtime should pivot from fixed path/tower vocabulary to graph-first software-system vocabulary.

### Content Types

`LevelConfig` should include:

- `id`
- `graphId`
- `startingState`
- `availableComponents`
- `waves`
- `winCondition`
- `lossCondition`
- `recaps`

`GraphDef` should include:

- `grid`
- `nodes`
- `ports`
- `edges`
- `incidentPortals`
- `serviceCore`
- `objectives`
- `terrain`

`GraphDef` is the single owner for authored initial topology. `LevelConfig.graphId` selects that topology, and `LevelConfig.startingState` owns level state such as budget, health, unlocks, selected wave, and tutorial flags. A level must not redefine `GraphDef.nodes` or `GraphDef.edges`; if a scenario needs a different starting graph, author a separate `GraphDef`.

`GraphNodeDef` should include:

- `id`
- `componentType`
- grid position
- dimensions

Authored port definitions live only in `GraphDef.ports`; `PortDef.nodeId` associates each port with its owning node. Node-local port lists in runtime snapshots should be derived from that collection, not authored separately.

Runtime node state such as active, saturated, blocked, or warning belongs in simulator snapshots and preview results, not authored content schemas.

`PortDef` should include:

- `id`
- `nodeId`
- `type`
- direction
- local anchor position
- compatibility tags

`GraphEdgeDef` should include:

- `id`
- `fromNodeId`
- `fromPortId`
- `toNodeId`
- `toPortId`
- `edgeType`

Edge endpoints are node-scoped: `fromPortId` resolves inside `fromNodeId`, and `toPortId` resolves inside `toNodeId`. This allows common component-local port ids such as `request.in` while keeping every edge endpoint unambiguous.

Compatibility results, warning states, and invalid reasons are derived by graph validation and preview systems; authored edges must not store those derived fields.

`ComponentDef` should include:

- `id`
- `family`
- `cost`
- `ports`
- `allowedUpstream`
- `allowedDownstream`
- `dependencies`
- `stats`
- `states`
- `softwareShadow`

`RequestDef` should include:

- `id`
- `kind`
- `workCost`
- `traversalSpeed`
- `reward`
- `leakDamage`
- `threatTraits`
- `softwareShadow`

`WaveDef` should include:

- `id`
- `preview`
- `spawnSchedule`
- `requestTypes`
- `buildCountdownTicks`
- `recapId`

### Commands

Active graph commands:

- `PlaceComponent`
- `RemoveComponent`
- `ConnectPorts`
- `DisconnectEdge`
- `StartWave`
- `SelectGraphItem`
- `HoverGraphItem`
- `CancelGraphMode`

`StartWave` may remain for development and early player agency, but the target design supports build countdowns and auto-starting waves.

### View/Input Contracts

Define shared view-facing contracts before splitting Phaser and React work:

- `ComponentBuildIntent`: selected component family, affordability state, hovered grid cell, and placement validity.
- `GraphEditorInput`: current editor mode, pointer world position, grid cell, active port drag, selected component, and pending command.
- `SelectionState`: selected component, port, edge, request, or empty selection.
- `HoverState`: hovered grid cell, component, port, edge, request, HUD control, or empty hover.
- `PlacementPreview`: component family, footprint, affordability state, and placement validity.
- `ConnectionPreview`: source port, candidate target port, compatibility result, directed edge preview, and invalid reason.
- `RoutePreview`: valid routes, broken routes, dependency warnings, and edge direction from Incident Portal to Service Core.
- `WavePreview`: next wave ID, enemy composition, countdown, and short game-facing warning.
- `CameraControl`: pan, zoom, fit-view, center-on-selection, and pointer-to-world mapping state.

React may create build intent from HUD controls. Phaser may update hover/selection intent from battlefield pointers. The simulator still owns whether commands are accepted.

### Snapshot

`SimSnapshot` should include:

- `tick`
- `phase`
- `meters`
- `graph`
- `components`
- `requests`
- `workSignals`
- `effects`
- `wave`
- `warnings`
- `cameraHints`

`meters` should include:

- `townHealth`
- `buildBudget`
- `pressure`

### Events

`SimEvent` should include enough information to animate:

- Request spawned.
- Request traversed an edge or entered/exited a component.
- Component placed.
- Ports connected or disconnected.
- Component targeted.
- Processor work claimed.
- Request processed.
- Request buffered, routed, rejected, cached, observed, persisted, or quarantined.
- Graph warning changed.
- Request resolved.
- Request leaked to Service Core.
- Service Core Health changed.
- Budget changed.
- Wave started.
- Wave ended.

## Systems

Suggested simulator systems:

- `WaveSystem`: schedules enemy spawns and wave end conditions.
- `GraphValidationSystem`: validates ports, directed edges, dependencies, cycles, fanout, and entry-to-core routes.
- `GraphTraversalSystem`: moves requests deterministically along directed graph edges and through component nodes.
- `ComponentEffectSystem`: applies component behavior such as processing, buffering, routing, validation, caching, observability, persistence, and quarantine.
- `GraphWarningSystem`: derives blocked, invalid, risky, and info warnings from graph state before and during waves.
- `GraphEditorInput`: turns placement, selection, port dragging, route preview, and cancel interactions into deterministic commands.
- `LeakSystem`: reduces Service Core Health when unresolved requests reach the Service Core.
- `EconomySystem`: awards and spends Build Budget.
- `PressureSystem`: derives pressure from request count, backlog, route risk, and near-leaks.

Delay backend-pipeline systems as literal lifecycle stages. Their concepts reappear as player-built components: Request Queue and Request Processor.

## Render Contract

Phaser owns:

- Graph board drawing.
- Component, port, edge, arrowhead, warning, and request rendering.
- Request sprites moving along directed graph edges.
- Component sprites and active animations.
- Processing, buffer, routing, leak, edge preview, and route preview effects.
- Pointer input over the battlefield.

React owns:

- HUD.
- Component build controls.
- Wave preview.
- Component/edge selection and inspect panel.
- Recap.
- Settings/diagnostics when enabled.

Neither Phaser nor React owns game truth.

## Asset Pipeline

Use:

- Aseprite Lua recipes as source instructions.
- Generated `.aseprite` sources for editable assets.
- PNG sprite sheets and JSON atlas metadata for Phaser.
- Manifest metadata to verify coverage.

Generated outputs live under `src/assets/generated/`. Recipes live under `tools/assets/aseprite/recipes/`.

Do not commit review screenshots, GIFs, demo scenes, or temporary QA exports.

## Testing Stack

Use the smallest test that proves the change:

- Transitional content/schema tests may still cover historical level, map, tower, enemy, and wave definitions until runtime migration completes.
- Content/schema tests for graph nodes, ports, edges, components, requests, warnings, and waves.
- Simulator tests for deterministic validation, traversal, component effects, leaks, rewards, and wave end.
- React tests for HUD/component build controls and warning lists.
- Phaser/browser smoke tests for visible canvas, HUD, no blocking console errors, nonblank graph board, ports, edges, warnings, and moving requests.

Browser smoke should verify the play screen reads as graph-first strategy: visible components on grid cells, port dots, directed edges with arrowheads, request motion, warnings, pan/zoom readability, and Service Core.

## Migration Boundary

Current runtime still contains some superseded prototype scaffolding. The safe course is:

1. Keep T013 and TD001-TD007 asset/render work as historical prototype evidence.
2. Land the planning correction.
3. Start the graph runtime refactor from new roadmap tasks.
4. Do not rename every existing runtime type in this planning branch.

The first implementation task after this pivot should create graph schemas and simulator contracts before touching Phaser animation polish.
