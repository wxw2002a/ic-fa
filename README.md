# ic-fa PenPad

A local-first clinical measurement workspace for four browser-based visuomotor activities:

- **Dot-to-dot** — ordered connections, path deviation, sequencing errors, pauses, and completion time.
- **Tracing** — circle, square, triangle, star, and flower boundaries with deviation, curvature, similarity, velocity, smoothness, pause, and stroke metrics.
- **Color filling** — palette and brush controls with fill density, boundary violations, coverage consistency, color sequence, and accuracy.
- **Free drawing** — open-ended pen, touch, or mouse drawing with undo/redo, pressure (when available), speed, smoothness, pauses, and spatial coverage.

## Run locally

Open `index.html` directly, or start a local server:

```bash
python3 -m http.server 8080
```

Then visit `http://localhost:8080`.

The deployed site is available at **https://wxw2002a.github.io/ic-fa/**.

## Input device support

- **Apple Pencil and pressure-sensitive styluses** use Pointer Events for normalized pressure, tilt, altitude/azimuth (when reported), contact geometry, and high-frequency coalesced samples. Dynamic pressure changes the rendered stroke width.
- **Touchscreens** support direct finger drawing and use touch pressure when the browser reports a real value.
- **Mouse and computer trackpads** support press-and-drag drawing. A normal trackpad is exposed to websites as a mouse, so Chrome/Safari generally do not provide its absolute finger path or standardized pressure; the interface reports that limitation instead of treating the browser's fixed `0.5` fallback as sensor data.

For the best Apple Pencil capture, open the HTTPS GitHub Pages site in an up-to-date iPad browser. Hardware pressure and angle still require a real-device test because desktop browser emulation cannot reproduce the Pencil sensors.

## Measurement and interpretation layers

PenPad now implements the full evidence pipeline defined in **PenPad – Clinical Data Architecture**:

1. Clinical Objectives
2. Clinical Constructs
3. Motion-derived and task-derived metrics
4. Direct and computed measurements
5. Timestamped raw data

The interface keeps these layers visibly separate. Its interpretation framework produces factual, task-level observations for clinician-led review only. It does not apply normative comparisons, diagnostic labels, or risk classifications.

## Clinical data export

Session exports use schema version 4. Every activity contains its own `PenPadRawDataPacket` so records from different tasks are never mixed:

- `pen_motion` — timestamp, canvas position, pointer type, reported/validated pressure, contact state, tilt axes and angles, contact geometry, normalized/task coordinates, and instantaneous velocity/acceleration.
- `task_interaction` — boundary distance, pause intervals, stroke start/end, and the color-filling density map.
- `events` — task lifecycle, pen contact, boundary violations, wrong sequence, and completion events.

Exports also include computed measurements, the required derived metrics, clinical objective/construct mappings, and a non-diagnostic task observation. The formal Draft 2020-12 contract is in [`penpad-clinical-data.schema.json`](./penpad-clinical-data.schema.json).

## Data and scoring safeguards

- Activity data remains in the current browser tab unless the user explicitly exports a JSON session.
- Exported data includes task configuration, synchronized raw trajectories, task interactions, events, available pen sensors, computed measurements, and calculated task metrics.
- Mouse, trackpad, and touch input remain fully usable, but pressure-dependent metrics show `N/A` until the input produces a value distinguishable from the Pointer Events `0.5` no-sensor fallback.
- Working memory is not inferred from these four activities because the supplied specification does not define a delayed-recall protocol.
- All scores are transparent experimental behavioral estimates. They are not medical or psychological assessments and must not be used as a diagnosis.
