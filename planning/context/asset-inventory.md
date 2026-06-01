# Asset Inventory

## Verdict

Build custom animated pixel assets from scratch, but wire only the subset needed by the current roadmap task.

This file is the asset contract: names, purpose, animation needs, and roadmap scope.

Keep the generated atlas and Aseprite pipeline aligned with the graph-first software-system vocabulary. Historical TD assets remain useful prototype evidence, but new roadmap work should generate only the graph asset delta it needs.

## Asset Rules

- Every gameplay asset gets at least one animated state.
- Source recipes live in `tools/assets/aseprite/recipes/`.
- Generated outputs live in `src/assets/generated/`.
- Runtime exports should be PNG sprite sheets plus JSON metadata.
- Manifest metadata should prove required asset IDs exist.
- Do not commit review screenshots, GIFs, demo scenes, or temporary QA exports.
- Assets should not depend on downloaded starter/vendor packs.
- First graph assets prioritize readability over polish.

## Naming

Use these IDs unless implementation finds a better local convention:

- `map-*` for terrain, portals, plazas, ambience, and historical/transitional road or pad pieces.
- `graph-node-*` for graph node frames, selection states, and placement shells.
- `graph-port-*` for input/output/support port dots and compatibility states.
- `graph-edge-*` for directed request, support, invalid, and preview edges.
- `component-*` for graph-first software component buildings.
- `tower-*` only for historical TD prototype assets until runtime migration removes or aliases them.
- `enemy-*` for attackers/incidents.
- `effect-*` for processing, buffer, route, leak, warning, and reward feedback.
- `effect-*` for single-use or short-lived feedback.
- `ui-*` for HUD icons, buttons, meters, frames, tooltips, and panels.
- `badge-*` for small software-role/state overlays.

Avoid adding generic placeholder IDs when a component, enemy, or meter already has a current runtime name.

## Active Graph Slice Assets

These assets are required for the graph-first direction.

### Graph Board Assets

| Asset id                | Purpose                                      | Size target      | Animation                         |
| ----------------------- | -------------------------------------------- | ---------------- | --------------------------------- |
| `graph-node-*`          | Generic component node shells and states     | 2x2 or 2x3 tiles | idle, selected, active, saturated |
| `graph-port-*`          | Input/output/support port dots               | 6-12 px          | hover, compatible, invalid pulse  |
| `graph-edge-request`    | Directed request-flow edge                   | scalable line    | flowing pulse with arrowheads     |
| `graph-edge-support`    | Directed or anchored support/telemetry edge  | scalable line    | softer support pulse              |
| `graph-edge-invalid`    | Broken or incompatible edge warning          | scalable line    | red dashed warning blink          |
| `graph-route-preview`   | Pre-wave route preview from portal to core   | scalable overlay | animated path sweep               |
| `graph-warning-blocked` | Hard-block warning marker for wave start     | 16x16 or 24x24   | urgent red alert blink            |
| `graph-warning-risky`   | Non-blocking dependency or route risk marker | 16x16 or 24x24   | amber caution pulse               |
| `map-incident-portal`   | Request/incidents entry point                | 2x2 tiles        | 4-frame opening pulse             |

### Graph Component Assets

| Asset id                      | Purpose                             | Size target | Animation                                          |
| ----------------------------- | ----------------------------------- | ----------- | -------------------------------------------------- |
| `component-api-gateway`       | Ingress and boundary component      | 2x2 tiles   | `idle`, `routing`, `blocked`; 3-5 frames each      |
| `component-request-processor` | Core processing component           | 2x2 tiles   | `idle`, `processing`, `saturated`; 3-5 frames each |
| `component-service-core`      | Protected Service Core graph target | 2x2 tiles   | `healthy`, `pressured`, `damaged`; 3-5 frames each |

### Graph Request Assets

| Asset id               | Purpose                       | Size target    | Animation             |
| ---------------------- | ----------------------------- | -------------- | --------------------- |
| `enemy-request-runner` | First graph request traversal | 16x16 or 24x24 | 4-frame run/glow loop |

## Historical TD Slice Assets

These assets document the corrected TD007 first playable and may remain as transitional runtime aliases. They are not required for the active graph-first playable except when a migration task explicitly aliases them.

### Map And Road Assets

Historical/transitional: road and build-pad assets document the TD prototype and may be aliased during migration. They are not the active graph routing model.

| Asset id                | Purpose                     | Size target       | Animation                       |
| ----------------------- | --------------------------- | ----------------- | ------------------------------- |
| `map-ground-grass`      | Base ground tile            | 32x32             | 2-frame grass/sparkle shift     |
| `map-road-straight`     | Straight enemy road         | 32x32             | 3-frame subtle directional flow |
| `map-road-corner`       | Road bend                   | 32x32             | 3-frame directional flow        |
| `map-road-fork`         | Load-balancer fork/junction | 32x32 or 2x2      | 3-frame branch pulse            |
| `map-incident-portal`   | Enemy spawn point           | 2x2 tiles         | 4-frame opening pulse           |
| `map-service-core`      | Protected Service Core      | 2x2 or 3x3 tiles  | 4-frame heartbeat / work state  |
| `map-build-pad`         | Empty build location        | 2x2 tiles         | 3-frame available pulse         |
| `map-build-pad-locked`  | Locked future build pad     | 2x2 tiles         | 2-frame dim pulse               |
| `map-placement-valid`   | Placement feedback          | pad-sized overlay | 3-frame green ring              |
| `map-placement-invalid` | Invalid placement feedback  | pad-sized overlay | 3-frame red shake               |

### Tower Assets

Historical/transitional: `tower-*` assets represent TD prototype components. New graph work should prefer `component-*` IDs.

| Asset id              | Purpose                            | Size target | Animation                                              |
| --------------------- | ---------------------------------- | ----------- | ------------------------------------------------------ |
| `tower-processor`     | Request Processor / processor pool | 2x2 tiles   | `idle`, `processing`, `saturated`; 3-5 frames each     |
| `tower-request-queue` | Limited queue/buffer tower         | 2x2 tiles   | `empty`, `holding`, `overflowing`; 3-5 frames each     |
| `tower-load-balancer` | Route splitter / fork controller   | 2x2 tiles   | `idle`, `routing`, `unhealthy-target`; 3-5 frames each |

### Enemy Assets

| Asset id               | Purpose               | Size target    | Animation                 |
| ---------------------- | --------------------- | -------------- | ------------------------- |
| `enemy-request-runner` | Basic fast attacker   | 16x16 or 24x24 | 4-frame run/glow loop     |
| `enemy-burst-swarm`    | Small group attacker  | 12-16 px each  | 4-frame quick jitter loop |
| `enemy-heavy-payload`  | Slow durable attacker | 24x24 or 32x32 | 4-frame heavy march loop  |

### Component Effect Assets

| Asset id                          | Purpose                                              | Size target           | Animation                 |
| --------------------------------- | ---------------------------------------------------- | --------------------- | ------------------------- |
| `effect-processor-claim`          | Processor claims request work                        | 24x24 or arc segment  | 3-5 frame claim/lock      |
| `effect-processor-complete`       | Processor completes request                          | 32x32                 | 4-frame ack burst         |
| `effect-enemy-resolved`           | Enemy defeated/resolved                              | 32x32                 | 6-frame green/cyan burst  |
| `effect-leak`                     | Enemy reaches Service Core                           | 32x32 or core overlay | 6-frame red impact        |
| `effect-budget-gain`              | Reward earned                                        | HUD/map flash         | 4-frame coin/data sparkle |
| `effect-service-core-health-loss` | Service Core Health falls                            | HUD/core flash        | 4-frame red pulse         |
| `effect-range-ring`               | Tower range preview                                  | scalable ring         | 4-frame shimmer           |
| `effect-coverage-link`            | Shows connected tower/road influence                 | line or tile overlay  | 3-frame pulse             |
| `effect-support-aura`             | Shows tower support radius                           | scalable aura         | 4-frame soft pulse        |
| `effect-route-arrow`              | Shows Load Balancer route choice                     | directional overlay   | 4-frame arrow pulse       |
| `effect-weak-coverage`            | Warns that a lane or routed branch is under-defended | road/pad overlay      | 4-frame warning blink     |
| `effect-queue-hold`               | Request Queue holding enemies                        | 32x32                 | 4-frame amber lock/loop   |
| `effect-route-split`              | Load Balancer Gate routes enemy                      | 32x32                 | 4-frame branch pulse      |
| `effect-wave-start`               | Wave starts                                          | screen/map overlay    | 6-frame warning sweep     |
| `effect-wave-end`                 | Wave ends                                            | screen/map overlay    | 6-frame settle/checkmark  |

### HUD And UI Assets

| Asset id                        | Purpose                         | Size target      | Animation                       |
| ------------------------------- | ------------------------------- | ---------------- | ------------------------------- |
| `ui-frame-hud`                  | Compact pixel HUD frame         | scalable 9-slice | 2-frame idle/alert border       |
| `ui-icon-service-core-health`   | Service Core Health meter icon  | 16x16 or 24x24   | 3-frame healthy/damaged pulse   |
| `ui-icon-build-budget`          | Build Budget icon               | 16x16 or 24x24   | 3-frame earn/spend sparkle      |
| `ui-icon-pressure`              | Pressure meter icon             | 16x16 or 24x24   | 3-frame stack/warning pulse     |
| `ui-button-build-processor`     | Request Processor build control | compact button   | hover/pressed/affordable states |
| `ui-button-build-request-queue` | Request Queue build control     | compact button   | hover/pressed/affordable states |
| `ui-button-build-load-balancer` | Load Balancer build control     | compact button   | hover/pressed/affordable states |
| `ui-wave-preview`               | Upcoming wave preview frame     | compact panel    | 2-frame open/attention state    |
| `ui-tooltip-panel`              | Concise hover tooltip frame     | scalable 9-slice | 2-frame subtle scan/fill        |

## Current Runtime Assets

These generated ideas are available to runtime code while fuller bespoke art is built:

| Asset id                                     | Meaning                                           |
| -------------------------------------------- | ------------------------------------------------- |
| `building-request-processor-*`               | Request Processor building states                 |
| `building-queue-tower-*`                     | Request Queue building states                     |
| `building-ingress-tower-*`                   | Ingress/routing tower states                      |
| `building-db-vault`                          | Stand-in for `map-service-core` or later DB Vault |
| `enemy-request-runner` / `enemy-burst-swarm` | First-slice enemy states                          |
| `ui-icon-service-core-health`                | Service Core Health meter icon                    |
| `ui-icon-pressure`                           | Pressure meter icon                               |

New graph gameplay assets should use the active graph/component names above. The TD names remain historical or transitional runtime aliases.

## Soon-After Graph Assets

Add these after the first graph loop works:

- `component-request-queue`
- `component-validation-gate`
- `component-cache-kiosk`
- `component-load-balancer-gate`
- `component-observability-beacon`
- `component-durable-vault`
- `component-dead-letter-trap`
- `enemy-heavy-payload`
- `enemy-malformed-glitch`
- `enemy-hot-key-rush`
- `enemy-hidden-spike`
- `enemy-duplicate-write`
- `enemy-poison-job`
- `effect-validation-reject`
- `effect-cache-hit`
- `effect-duplicate-neutralized`
- `effect-quarantine`
- `effect-hidden-trait-revealed`

## Experience Layer Assets

Keep these as style and future-polish targets so Production Town feels inhabited rather than abstract:

- Tiny operators for major component families: processor artificer, queue keeper, load balancer marshal, validation scribe, cache runner, DB warden.
- Low-contrast civic ambience: market banners, lantern strings, data fireflies, signal smoke, notice boards, bridge/canal props.
- Crowd state sets: calm town, alarmed town, celebration, evacuation, queue line pressure.
- Interaction feedback: grid-cell hover, component selected, command ping, affordable/unaffordable flash, upgrade applied, invalid action.
- Recap/transition effects: wave countdown, incident arrival, recap open, perfect wave, near-miss leak, system recovered.

These assets should not block the first graph loop. They become wiring targets only when readability and play are already working.

## Deferred Assets

Delay until the gameplay needs them:

- Docker/AWS/deployment meta assets.
- CI/CD release gate assets.
- AI-assisted workflow helpers.
- Operator portrait sets.
- Campaign map.
- Multiplayer raid UI.

## Production Order

1. Graph board shells, Incident Portal, Service Core, port dots, and route preview.
2. API Gateway, Request Processor, request-flow edge, request runner, processor-complete/resolved/leak effects.
3. Invalid/support edges, blocked/risky warnings, and browser smoke manifest coverage.
4. Request Queue, Burst Swarm, queue/overflow effects, and support-link preview.
5. Load Balancer Gate, Heavy Payload, route-split effects, arrowheads, and risky-route warning.
6. HUD icons, graph build controls, wave preview, tooltip panel.
