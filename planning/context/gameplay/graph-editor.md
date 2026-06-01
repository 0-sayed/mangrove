# Graph Editor Contract

This file owns the board, camera, and graph-authoring interaction contract.

Camera and graph editing are foundation mechanics. Large software systems cannot fit inside a fixed canvas without pan, zoom, route preview, and dependency highlighting.

## Board Scale Target

- The first graph level may fit on one screen, but the board model must support larger systems from the start.
- Use a 2D grid so component placement is legible and stable.
- Components occupy one or more grid cells.
- Edges may cross empty cells, but they should avoid hiding ports, labels, warnings, and active requests.
- The board must support multiple Incident Portals and multiple protected objectives later.

## Camera Requirements

- Pan with mouse drag, middle mouse, touch drag, or keyboard.
- Zoom in and out smoothly.
- Fit the whole graph to view.
- Center on selected component, active request, entry point, warning, or protected objective.
- Clamp zoom so labels, ports, and request motion stay readable.
- Preserve pointer-to-world accuracy when panned or zoomed.
- Keep HUD controls independent from board zoom.
- Add minimap or overview mode once authored levels exceed one screen.

## Editor Modes

| Mode          | Purpose                                         |
| ------------- | ----------------------------------------------- |
| Inspect       | Select nodes, ports, edges, requests, warnings. |
| Build         | Preview and place a component on valid cells.   |
| Connect       | Drag from an output port to a compatible input. |
| Pan           | Move the camera without changing graph state.   |
| Route Preview | Show derived request paths and blocked reasons. |

Cancel returns to Inspect without changing graph state.

## Placement UX

- Show the component footprint before placement.
- Mark valid cells with a readable positive state.
- Mark invalid cells with a reason: occupied, locked, outside board, dependency missing, or unaffordable.
- Snap placement to grid.
- Keep component labels and port dots readable immediately after placement.
- New components should enter selected state so the player can connect or inspect them.

## Port And Edge Authoring

- Ports are visible dots on node borders.
- Hovering a port shows type, direction, and compatible targets.
- Drag starts only from output ports for request-flow edges.
- Drag preview follows the pointer in world coordinates.
- Compatible target ports snap and glow.
- Incompatible target ports reject with a concise reason.
- Completed edges show direction with arrowheads.
- Removing an edge recalculates route preview and warnings immediately.

## Route Preview

- Show all valid request routes from each Incident Portal to each Service Core.
- Show the minimum valid route in Level 1: `Incident Portal -> API Gateway -> Request Processor -> Service Core`.
- Highlight broken routes with the first blocking reason.
- Distinguish request-flow edges from support/telemetry edges.
- Preview request movement before wave start when the graph is valid.

## Warning Interactions

- Warnings are visible on the board and in the HUD list.
- Selecting a warning centers the camera on the relevant node, port, edge, or route.
- Hard-block warnings disable wave start.
- Risk warnings allow wave start but explain the likely failure mode.
- Dismissal is allowed only for info warnings; hard blocks and invalid states remain until fixed.

## Inspector Behavior

The inspector should show:

- Component role and software concept.
- Ports and connected edges.
- Allowed upstream and downstream component types.
- Prerequisite and current dependency state.
- Effect on matching request traits.
- Backlog, capacity, route health, or warning metrics where relevant.
- Upstream and downstream dependency highlights on hover or selection.

## Accessibility Interactions

- Keyboard can move selection between nodes, ports, and edges.
- Keyboard can pan, zoom, fit view, cancel, delete selected edge, and open route preview.
- Focus states must be visible without relying on color alone.
- Warning severities need icon/shape differences as well as color.
- Text labels must fit inside HUD and inspector surfaces at supported viewports.

## Debug And Authoring Tools

Development builds should expose:

- Toggle graph ids.
- Toggle port types.
- Toggle route preview.
- Toggle warning overlays.
- Show pointer world coordinates.
- Show camera zoom and pan values.
- Dump graph validation result.
- Replay a deterministic request path.

Debug tools must not become the player-facing explanation for core rules.
