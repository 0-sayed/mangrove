# TD Task Contracts

> **Historical after TD007:** These contracts describe the completed road/pad/range tower-defense prototype slice. They are useful for understanding existing runtime behavior, but they are not the active roadmap for new work.
>
> Active graph-first work starts from `planning/context/graph-task-contracts.md`.

This file holds historical/transitional acceptance contracts for TD001-TD007 and superseded TD008-TD012 planning.

`tasks.md` should stay as the agent-pickable task index and execution-wave table. Put detailed task scope here or in the relevant context file.

Gameplay design detail belongs in `planning/context/gameplay/`. Keep this file focused on implementation acceptance contracts.

Gameplay behavior, component relationships, target priority, state machines, and gameplay constants are defined in `planning/context/gameplay/mechanics-contract.md`. When this file and the mechanics contract conflict, fix the conflict before implementing the task.

## TD001 - Define TD Content And Runtime Contracts

Goal:

- Replace active content contracts with map/path/build-pad/tower/enemy/wave definitions and shared runtime contracts.

Must cover:

- `MapDef`
- `PathDef`
- `BuildPadDef`
- `TowerDef`
- `EnemyDef`
- `WaveDef`
- `LevelConfig`
- `Command`
- `SimSnapshot`
- `SimEvent`
- `BuildIntent`
- `SelectionState`
- `HoverState`
- `RangePreview`
- `ConnectionPreview`
- `WavePreview`
- Runtime schema validation tests.

Do not implement combat here.

## TD002 - Implement Enemy Travel, Waves, Leaks, And Economy

Goal:

- Add deterministic wave spawning, enemy path travel, leak damage, build budget rewards, and replay/hash tests.

Must cover:

- Enemy movement by path progress.
- Wave spawn schedule and wave phase transitions.
- Service Core Health loss on leaks.
- Build Budget rewards.
- Pressure derived from active enemies and near-leaks.
- Deterministic replay/hash tests.

Do not implement tower targeting, processing effects, queue, or routing here.

## TD003 - Implement Tower Combat, Queue, And Routing

Goal:

- Add the first tower mechanics on top of the deterministic travel core.

Must cover:

- Build Tower command validation.
- Tower range checks.
- Request Processor work capacity.
- Request Queue hold/release capacity.
- Load Balancer Gate route choice at a fork.
- Component synergy rules: Request Queue creates a queue window for nearby Request Processors; Load Balancer Gate prefers routes with healthier downstream coverage.
- Weak-coverage and overload warnings derived from tower/path state.
- Enemy resolved events.
- Processing/buffer/route effect payloads for rendering.

Do not make Phaser own gameplay truth.

## TD004 - Author First TD Level Content

Goal:

- Create `Traffic Surge At The Gate` as the first real TD level.

Must include:

- One main road.
- One Service Core.
- One Incident Portal.
- Processor/Queue/Load Balancer build pads.
- Pad placement that creates at least one clear Processor + Queue synergy and one Load Balancer route decision.
- Normal Flow, Burst Surge, Hot Shard waves.
- Request Runner, Burst Swarm, Heavy Payload enemies.
- Request Processor, Request Queue, Load Balancer Gate components.
- Post-wave software laws.

## TD005 - Render TD Combat Readability In Phaser

Goal:

- Make the game visibly read as tower defense.

Must show:

- Full-screen battlefield.
- Roads before wave start.
- Incident Portal and Service Core.
- Build pads.
- Enemy movement along roads.
- Processor claim/process/complete feedback.
- Resolved, leak, queue, and route-split effects.
- Range preview on hover/selection.
- Coverage links, support auras, route arrows, and weak-coverage warnings.
- No visual effect that contradicts `planning/context/gameplay/mechanics-contract.md`.

## TD006 - Build TD HUD, Build Controls, And Tooltips

Goal:

- Replace prototype controls with real TD play controls.

Must show:

- Service Core Health.
- Build Budget.
- Pressure.
- Wave preview.
- Build buttons for Request Processor, Request Queue, Load Balancer Gate.
- Component hover/selection tooltip with one-line game job and one-line software shadow.
- Hover/selection surfaces that explain connected coverage in game terms.
- No large explanatory objective strip inside the playfield.
- Tooltip and HUD wording must match `planning/context/gameplay/mechanics-contract.md`.

Must retire these prototype/control terms from the primary in-wave UI:

- `Prepare`
- `No wave`
- `Start Normal Flow`
- `Processors`

Use component display names from the active catalog when naming build options or inspect panels.

## TD007 - Add TD Recap, Balance, And Browser Smoke

Goal:

- Verify the first TD slice is playable and understandable.

Must cover:

- Post-wave recap with enemies resolved, leaks, health delta, budget delta, and one software law.
- Balance pass for a compact three-wave first playable: build Request Processor, add Request Queue under swarm pressure, use Load Balancer Gate when route pressure appears, then see recap.
- Playtest notes must confirm whether the player can explain processor throughput, queue buffering, and load-balancer routing from visible behavior.
- Browser smoke for visible roads, enemies, components, HUD, and no blocking console errors.
- Typecheck and focused tests.

## TD008 - Define Validation Checkpoint Gameplay Contracts

Superseded by graph-first SG tasks. Validation remains a future graph-native component/threat after SG foundation exists.

Goal:

- Preserve the historical TD Validation Checkpoint plan as prototype context. Do not implement this as the next slice; translate the useful validation ideas into graph-native SG work after the graph foundation exists.

Must cover:

- Update `planning/context/gameplay/mechanics-contract.md` with Validation Gate behavior, malformed traffic rules, target priority, failure modes, visual contract, and gameplay constants.
- Update `planning/context/gameplay/components.md` with Validation Gate role, dependency, game verb, software shadow, and component relationships.
- Update `planning/context/gameplay/threats.md` with Malformed Glitch pressure shape, what it punishes, expected answer, and readable traits.
- Update `planning/context/gameplay/levels.md` and `planning/context/gameplay/waves.md` with a compact Validation Checkpoint level and wave script.
- Update `planning/context/asset-inventory.md` only for the assets required by this slice.
- Keep the new slice to one new component family and one new enemy family.

Do not implement simulator, Phaser, HUD, or runtime content here.

## TD009 - Implement Malformed Traffic And Validation Filtering

Superseded by graph-first SG tasks. Validation remains a future graph-native component/threat after SG foundation exists.

Goal:

- Add deterministic validation behavior to the simulator and runtime contracts.

Must cover:

- Extend content schemas for a Validation Gate tower kind and malformed enemy traits.
- Add Validation Gate catalog/runtime definitions.
- Add Malformed Glitch enemy support.
- Validation Gate rejects malformed traffic inside range before it consumes processor work.
- Validation Gate does not damage normal traffic.
- Malformed traffic that reaches processors without validation wastes or consumes processor capacity according to the TD008 contract.
- Simulator events identify validation reject and malformed-work outcomes for rendering and recap.
- Replay/hash tests prove deterministic validation behavior.
- Focused simulator/content tests cover reject, pass-through, no-normal-traffic damage, and processor-capacity waste.

Do not make Phaser or React own validation truth.

## TD010 - Author Validation Checkpoint Level Content

Superseded by graph-first SG tasks. Validation remains a future graph-native component/threat after SG foundation exists.

Goal:

- Add the second playable level content that teaches boundary validation.

Must include:

- One authored Validation Checkpoint map or a deliberate reuse of the Level 1 map with documented differences.
- Build pads that make Validation Gate placement matter before expensive processing.
- Malformed Glitch debut wave.
- At least one remix wave that combines Malformed Glitch with Request Runner or Burst Swarm.
- Available towers that reuse Request Processor and introduce Validation Gate without forcing unrelated new systems.
- Wave previews that describe malformed pressure in game terms before the wave starts.
- Post-wave laws that tie validation to protecting downstream capacity.
- Runtime content tests for schema validity, level availability, wave scripts, and recap laws.

Do not add Cache Kiosk, Durable Vault, Observability Beacon, duplicate requests, poison jobs, or campaign progression here.

## TD011 - Render Validation Readability In Phaser

Superseded by graph-first SG tasks. Validation remains a future graph-native component/threat after SG foundation exists.

Goal:

- Make malformed traffic and validation outcomes readable on the battlefield.

Must show:

- Malformed Glitch enemy silhouette or state that is distinguishable from Level 1 enemies.
- Validation Gate build pad/tower rendering.
- Validation range preview.
- Validation reject effect.
- Malformed traffic reaching a processor must look like wasted capacity, not normal completion.
- Rejected traffic must not look like generic weapon damage.
- Asset manifest coverage for the new validation assets used by runtime code.
- Focused Phaser/view tests for validation effect payloads and asset references.

Do not change validation rules in rendering code.

## TD012 - Add Validation HUD, Recap, Balance, And Smoke

Superseded by graph-first SG tasks. Validation remains a future graph-native component/threat after SG foundation exists.

Goal:

- Make Validation Checkpoint playable and understandable from the React shell.

Must cover:

- A minimal level selection or level-start path that lets the player run Validation Checkpoint locally.
- Build controls and tooltips for Validation Gate.
- Wave preview labels for malformed pressure.
- Recap metrics or wording that distinguishes rejected malformed traffic from normally resolved traffic.
- Balance pass for a compact Validation Checkpoint slice: first see malformed pressure, then place Validation Gate, then survive a mixed wave.
- Playtest notes must confirm whether the player can explain why validating before processing preserves capacity.
- Browser smoke for Level 1 still loading and Validation Checkpoint loading with visible roads, enemies, components, HUD, and no blocking console errors.
- Typecheck and focused tests.
