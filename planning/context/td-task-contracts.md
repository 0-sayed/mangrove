# TD Task Contracts

This file holds the detailed acceptance contracts for tasks listed in `planning/roadmap/tasks.md`.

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
