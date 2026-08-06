const $ = id => document.getElementById(id);

const canvas = $('activityCanvas');
const context = canvas.getContext('2d');
const previewCanvas = $('previewCanvas');
const previewContext = previewCanvas.getContext('2d');
const inkCanvas = document.createElement('canvas');
const inkContext = inkCanvas.getContext('2d');

const APP_NAME = 'ic-fa PenPad';
const PAUSE_THRESHOLD_MS = 700;
const PRESSURE_DEFAULT = 0.5;
const PRESSURE_EPSILON = 0.01;
const PEN_TOUCH_GUARD_MS = 900;
const POINTER_TYPES = ['pen', 'touch', 'mouse', 'unknown'];
const PALETTE = [
  { name: 'Ink', value: '#17263f' },
  { name: 'Red', value: '#ed4b45' },
  { name: 'Orange', value: '#f18b2b' },
  { name: 'Yellow', value: '#f3c71f' },
  { name: 'Green', value: '#20ad68' },
  { name: 'Blue', value: '#2f73e8' },
  { name: 'Purple', value: '#7b4de1' },
  { name: 'Pink', value: '#e86fb2' }
];
const BRUSHES = [5, 10, 18];

const CLINICAL_DATA_ARCHITECTURE = {
  version: '1.0',
  clinicalObjectives: [
    'Sustained Attention',
    'Visuomotor Integration',
    'Motor Control Stability',
    'Sensorimotor Integration',
    'Executive Function (planning, sequencing, error monitoring)',
    'Impulsivity Reduction'
  ],
  clinicalConstructs: [
    'Visuomotor Accuracy',
    'Movement Control Consistency',
    'Attention Control',
    'Planning & Sequencing',
    'Error Monitoring',
    'Performance Consistency',
    'Impulse Control'
  ],
  derivedMetricDefinitions: {
    motionDerived: [
      'Stroke Variability',
      'Movement Smoothness',
      'Pause Frequency',
      'Mean Pen Velocity',
      'Pen Velocity Variability',
      'Mean Pen Acceleration',
      'Pen Acceleration Variability'
    ],
    taskDerived: [
      'Completion Time',
      'Boundary Deviation',
      'Shape Similarity',
      'Coverage Consistency',
      'Error Count'
    ]
  },
  measurementDefinitions: {
    direct: ['Timestamp', 'Pointer Position (x, y)', 'Pressure', 'Contact State', 'Stylus Tilt'],
    computed: [
      'Instantaneous Pen Velocity',
      'Instantaneous Pen Acceleration',
      'Distance to Boundary',
      'Pause Duration',
      'Stroke Segmentation',
      'Stroke Direction Vectors',
      'Fill Density Map'
    ]
  }
};

const MODE_CONFIG = {
  dot: {
    step: '01',
    kicker: 'SEQUENCING ACTIVITY',
    title: 'Dot-to-dot',
    description: 'Connect each numbered dot in order without skipping ahead.',
    instruction: 'Start at dot 1 and drag to dot 2.',
    hint: 'Release over the next dot to complete each connection.',
    tip: 'Move steadily from one dot to the next.',
    measuresTitle: 'Sequencing & sustained attention',
    measures: ['Sequencing ability', 'Sustained attention', 'Impulse-control construct', 'Visuomotor accuracy', 'Motor planning', 'Error patterns'],
    clinical: {
      objectives: ['Sustained Attention', 'Executive Function', 'Impulsivity Reduction'],
      constructs: ['Planning & Sequencing', 'Attention Control', 'Error Monitoring', 'Impulse Control'],
      evidence: ['Sequence Accuracy', 'Error Count', 'Pause Frequency', 'Completion Time', 'Boundary Deviation']
    },
    theme: ['#286ee8', '#edf4ff', '40, 110, 232']
  },
  trace: {
    step: '02',
    kicker: 'SHAPE-FOLLOWING ACTIVITY',
    title: 'Tracing',
    description: 'Trace the complete boundary while keeping your movement steady.',
    instruction: 'Begin at the green marker and follow the dotted line.',
    hint: 'You may lift your pen; continue close to the remaining boundary.',
    tip: 'A steady pace is usually more accurate than a fast one.',
    measuresTitle: 'Accuracy & motor stability',
    measures: ['Visuomotor accuracy', 'Fine motor stability', 'Attention control', 'Movement smoothness', 'Eye–hand coordination', 'Error patterns'],
    clinical: {
      objectives: ['Visuomotor Integration', 'Motor Control Stability', 'Sensorimotor Integration', 'Sustained Attention'],
      constructs: ['Visuomotor Accuracy', 'Movement Control Consistency', 'Attention Control', 'Performance Consistency'],
      evidence: ['Boundary Deviation', 'Shape Similarity', 'Movement Smoothness', 'Pen Velocity Variability', 'Pause Frequency']
    },
    theme: ['#12a66a', '#eaf8f2', '18, 166, 106']
  },
  fill: {
    step: '03',
    kicker: 'BOUNDARY-CONTROL ACTIVITY',
    title: 'Color filling',
    description: 'Fill the shape evenly while keeping your brush inside the boundary.',
    instruction: 'Fill the shape with color without crossing the outline.',
    hint: 'Choose a color and brush size, then cover the whole region.',
    tip: 'Use smaller strokes near the edge and broader strokes in the center.',
    measuresTitle: 'Boundary control & planning',
    measures: ['Sustained attention', 'Impulse-control construct', 'Planning & sequencing', 'Boundary control', 'Visuomotor control', 'Coverage consistency'],
    clinical: {
      objectives: ['Sustained Attention', 'Visuomotor Integration', 'Executive Function', 'Impulsivity Reduction'],
      constructs: ['Attention Control', 'Planning & Sequencing', 'Error Monitoring', 'Impulse Control'],
      evidence: ['Boundary Deviation', 'Coverage Consistency', 'Error Count', 'Completion Time', 'Pause Frequency']
    },
    theme: ['#7b4de1', '#f3edff', '123, 77, 225']
  },
  free: {
    step: '04',
    kicker: 'OPEN-ENDED ACTIVITY',
    title: 'Free drawing',
    description: 'Draw freely and explore your natural movement rhythm.',
    instruction: 'Draw anything you like.',
    hint: 'Your timing, pressure, speed, and stroke pattern stay local.',
    tip: 'There is no right answer—draw at a comfortable pace.',
    measuresTitle: 'Drawing rhythm & fine motor control',
    measures: ['Movement consistency', 'Fine motor control', 'Stroke patterns', 'Pressure variation', 'Spatial exploration', 'Drawing rhythm'],
    clinical: {
      objectives: ['Motor Control Stability', 'Sensorimotor Integration'],
      constructs: ['Movement Control Consistency', 'Performance Consistency'],
      evidence: ['Stroke Variability', 'Movement Smoothness', 'Mean Pen Velocity', 'Pen Velocity Variability', 'Pen Acceleration Variability', 'Pause Frequency']
    },
    theme: ['#2567dd', '#edf3ff', '37, 103, 221']
  }
};

const PIPELINE_CONFIG = {
  dot: {
    metric: 'Pause Frequency',
    measurement: 'Pause Duration',
    raw: 'Timestamp + Pen State'
  },
  trace: {
    metric: 'Boundary Deviation',
    measurement: 'Distance to Boundary',
    raw: 'Pen Position + Timestamp'
  },
  fill: {
    metric: 'Coverage Consistency',
    measurement: 'Fill Density Map',
    raw: 'Pen Position + Contact'
  },
  free: {
    metric: 'Stroke Variability',
    measurement: 'Stroke Segmentation',
    raw: 'Pen Motion Samples'
  }
};

const activityStates = {};
let activeMode = 'dot';
let activeState;
let activeProductView = 'activity';
let canvasSize = { width: 0, height: 0, dpr: 1 };
let previewSize = { width: 0, height: 0, dpr: 1 };
let activePointerId = null;
let activePointerType = null;
let activeContactStrokeId = null;
let activeContactLastPoint = null;
let activeContactCheckpoint = null;
let lastPenInputAt = -Infinity;
let renderQueued = false;
let renderForceQueued = false;
let lastPreviewRender = 0;
let lastAnalysisRender = 0;
let toastTimer = null;
let resizeFrame = null;

function clamp(value, min = 0, max = 100) {
  return Math.max(min, Math.min(max, value));
}

function average(values) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

function standardDeviation(values) {
  if (values.length < 2) return 0;
  const mean = average(values);
  return Math.sqrt(average(values.map(value => (value - mean) ** 2)));
}

function round(value, digits = 0) {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
}

function normalizedPointerType(value) {
  return POINTER_TYPES.includes(value) ? value : 'unknown';
}

function summarizePressureValues(values) {
  const samples = [];
  let minimum = null;
  let maximum = null;
  let confirmed = false;
  values.forEach(value => {
    if (!Number.isFinite(value)) return;
    const normalized = clamp(value, 0, 1);
    samples.push(normalized);
    minimum = minimum == null ? normalized : Math.min(minimum, normalized);
    maximum = maximum == null ? normalized : Math.max(maximum, normalized);
    if (Math.abs(normalized - PRESSURE_DEFAULT) > PRESSURE_EPSILON) confirmed = true;
  });
  const range = minimum == null || maximum == null ? null : maximum - minimum;
  confirmed ||= range != null && range > PRESSURE_EPSILON;
  return { samples, minimum, maximum, range, reported: samples.length > 0, confirmed };
}

function altitudeFromTilt(tiltX, tiltY) {
  if (!Number.isFinite(tiltX) || !Number.isFinite(tiltY)) return null;
  if (Math.abs(tiltX) >= 90 || Math.abs(tiltY) >= 90) return 0;
  const x = tiltX * Math.PI / 180;
  const y = tiltY * Math.PI / 180;
  const tangentMagnitude = Math.hypot(Math.tan(x), Math.tan(y));
  return tangentMagnitude === 0 ? Math.PI / 2 : Math.atan(1 / tangentMagnitude);
}

function createSensorAccumulator() {
  return {
    pressureCount: 0,
    pressureMinimum: null,
    pressureMaximum: null,
    pressureConfirmed: false,
    lastPressure: null,
    lastPressureTimestamp: -Infinity,
    tiltValuesPresent: false,
    tiltConfirmed: false,
    lastTilt: null,
    lastTiltTimestamp: -Infinity
  };
}

function createSensorStats() {
  return Object.fromEntries(POINTER_TYPES.map(type => [type, createSensorAccumulator()]));
}

function cloneSensorStats(sensorStats) {
  return Object.fromEntries(POINTER_TYPES.map(type => {
    const stats = sensorStats[type] || createSensorAccumulator();
    return [type, {
      ...stats,
      lastPressure: stats.lastPressure ? { ...stats.lastPressure } : null,
      lastTilt: stats.lastTilt ? { ...stats.lastTilt } : null
    }];
  }));
}

function accumulateSensorSample(sensorStats, sample, isContact = true) {
  if (!isContact) return;
  const pointerType = normalizedPointerType(sample.pointer_type || sample.pointerType);
  const stats = sensorStats[pointerType];
  const timestamp = sample.timestamp ?? sample.activityTimeMs ?? performance.now();
  if (Number.isFinite(sample.pressure)) {
    const pressure = clamp(sample.pressure, 0, 1);
    stats.pressureCount += 1;
    stats.pressureMinimum = stats.pressureMinimum == null ? pressure : Math.min(stats.pressureMinimum, pressure);
    stats.pressureMaximum = stats.pressureMaximum == null ? pressure : Math.max(stats.pressureMaximum, pressure);
    stats.pressureConfirmed ||= Math.abs(pressure - PRESSURE_DEFAULT) > PRESSURE_EPSILON
      || stats.pressureMaximum - stats.pressureMinimum > PRESSURE_EPSILON;
    stats.lastPressure = sample;
    stats.lastPressureTimestamp = timestamp;
  }
  if (pointerType !== 'pen' || !Number.isFinite(sample.tilt)) return;
  const tiltX = sample.tilt_x ?? sample.tiltX;
  const tiltY = sample.tilt_y ?? sample.tiltY;
  const altitude = sample.altitude_angle_radians ?? sample.altitudeAngle;
  stats.tiltValuesPresent = true;
  stats.tiltConfirmed ||= Math.abs(tiltX || 0) > 0.1
    || Math.abs(tiltY || 0) > 0.1
    || (Number.isFinite(altitude) && Math.abs(altitude - Math.PI / 2) > 0.002);
  stats.lastTilt = sample;
  stats.lastTiltTimestamp = timestamp;
}

function sensorSummaryFromStats(sensorStats, pointerType = null) {
  const entries = (pointerType ? [normalizedPointerType(pointerType)] : POINTER_TYPES)
    .map(type => [type, sensorStats[type] || createSensorAccumulator()]);
  const pressureEntries = entries.filter(([, stats]) => stats.pressureCount > 0);
  const confirmedPressureEntries = pressureEntries.filter(([, stats]) => stats.pressureConfirmed);
  const pressureLastPool = confirmedPressureEntries.length ? confirmedPressureEntries : pressureEntries;
  const lastPressureEntry = pressureLastPool.reduce((latest, entry) => (
    !latest || entry[1].lastPressureTimestamp > latest[1].lastPressureTimestamp ? entry : latest
  ), null);
  const tiltEntries = entries.filter(([, stats]) => stats.tiltValuesPresent);
  const confirmedTiltEntries = tiltEntries.filter(([, stats]) => stats.tiltConfirmed);
  const tiltLastPool = confirmedTiltEntries.length ? confirmedTiltEntries : tiltEntries;
  const lastTiltEntry = tiltLastPool.reduce((latest, entry) => (
    !latest || entry[1].lastTiltTimestamp > latest[1].lastTiltTimestamp ? entry : latest
  ), null);
  const ranges = confirmedPressureEntries.map(([, stats]) => stats.pressureMaximum - stats.pressureMinimum);
  return {
    pressure: {
      reported: pressureEntries.length > 0,
      confirmed: confirmedPressureEntries.length > 0,
      range: ranges.length ? Math.max(...ranges) : pressureEntries.length === 1
        ? pressureEntries[0][1].pressureMaximum - pressureEntries[0][1].pressureMinimum
        : null
    },
    lastPressure: lastPressureEntry?.[1].lastPressure || null,
    tiltReported: tiltEntries.length > 0,
    tiltConfirmed: confirmedTiltEntries.length > 0,
    lastTilt: lastTiltEntry?.[1].lastTilt || null
  };
}

function inputSensorSummary(penMotion, pointerType = null) {
  const stats = createSensorStats();
  penMotion.forEach(item => accumulateSensorSample(stats, item, item.pen_state === 'pen_down'));
  return sensorSummaryFromStats(stats, pointerType);
}

function formatTime(milliseconds) {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function formatDuration(milliseconds) {
  if (!milliseconds) return '0.0 s';
  return `${(milliseconds / 1000).toFixed(1)} s`;
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function distanceUnits(a, b) {
  return Math.hypot(a.u - b.u, a.v - b.v);
}

function pointSegmentDistance(point, start, end, keys = ['x', 'y']) {
  const [xKey, yKey] = keys;
  const dx = end[xKey] - start[xKey];
  const dy = end[yKey] - start[yKey];
  if (!dx && !dy) return Math.hypot(point[xKey] - start[xKey], point[yKey] - start[yKey]);
  const t = clamp(((point[xKey] - start[xKey]) * dx + (point[yKey] - start[yKey]) * dy) / (dx * dx + dy * dy), 0, 1);
  return Math.hypot(point[xKey] - (start[xKey] + t * dx), point[yKey] - (start[yKey] + t * dy));
}

function pointInPolygon(point, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    const intersects = ((a.v > point.v) !== (b.v > point.v))
      && (point.u < (b.u - a.u) * (point.v - a.v) / ((b.v - a.v) || Number.EPSILON) + a.u);
    if (intersects) inside = !inside;
  }
  return inside;
}

function distanceToBoundary(point, polygon) {
  let minimum = Infinity;
  for (let i = 0; i < polygon.length; i++) {
    const start = polygon[i];
    const end = polygon[(i + 1) % polygon.length];
    minimum = Math.min(minimum, pointSegmentDistance(point, start, end, ['u', 'v']));
  }
  return minimum;
}

function samplePolygon(vertices, sampleCount = 240) {
  const loop = [...vertices, vertices[0]];
  const segmentLengths = [];
  let perimeter = 0;
  for (let i = 1; i < loop.length; i++) {
    const length = distanceUnits(loop[i - 1], loop[i]);
    segmentLengths.push(length);
    perimeter += length;
  }

  const samples = [];
  for (let i = 0; i < sampleCount; i++) {
    const targetDistance = (i / sampleCount) * perimeter;
    let walked = 0;
    for (let segment = 0; segment < segmentLengths.length; segment++) {
      const segmentLength = segmentLengths[segment];
      if (walked + segmentLength >= targetDistance || segment === segmentLengths.length - 1) {
        const ratio = segmentLength ? (targetDistance - walked) / segmentLength : 0;
        samples.push({
          u: loop[segment].u + (loop[segment + 1].u - loop[segment].u) * ratio,
          v: loop[segment].v + (loop[segment + 1].v - loop[segment].v) * ratio
        });
        break;
      }
      walked += segmentLength;
    }
  }
  return samples;
}

function makeShapeUnits(shape, level = 1, mode = 'trace') {
  const traceRadii = [0.325, 0.355, 0.385];
  const fillRadii = [0.38, 0.34, 0.30];
  const radius = (mode === 'fill' ? fillRadii : traceRadii)[level - 1] || 0.35;
  const samples = level === 3 ? 300 : 240;

  if (shape === 'circle') {
    return Array.from({ length: samples }, (_, index) => {
      const angle = -Math.PI / 2 + (index / samples) * Math.PI * 2;
      return { u: Math.cos(angle) * radius, v: Math.sin(angle) * radius };
    });
  }

  if (shape === 'flower') {
    const petals = level === 1 ? 5 : level === 2 ? 6 : 7;
    return Array.from({ length: samples }, (_, index) => {
      const angle = -Math.PI / 2 + (index / samples) * Math.PI * 2;
      const petalRadius = radius * (0.76 + 0.24 * Math.cos(petals * angle));
      return { u: Math.cos(angle) * petalRadius, v: Math.sin(angle) * petalRadius };
    });
  }

  if (shape === 'square') {
    return samplePolygon([
      { u: -radius, v: -radius },
      { u: radius, v: -radius },
      { u: radius, v: radius },
      { u: -radius, v: radius }
    ], samples);
  }

  if (shape === 'triangle') {
    return samplePolygon(Array.from({ length: 3 }, (_, index) => {
      const angle = -Math.PI / 2 + index * Math.PI * 2 / 3;
      return { u: Math.cos(angle) * radius, v: Math.sin(angle) * radius };
    }), samples);
  }

  const vertices = [];
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + i * Math.PI / 5;
    const pointRadius = i % 2 ? radius * 0.44 : radius;
    vertices.push({ u: Math.cos(angle) * pointRadius, v: Math.sin(angle) * pointRadius });
  }
  return samplePolygon(vertices, samples);
}

function makeDotUnits(level) {
  const counts = [10, 14, 18];
  const count = counts[level - 1] || counts[0];
  const source = makeShapeUnits('star', Math.min(level, 3), 'trace');
  return Array.from({ length: count }, (_, index) => {
    const sourceIndex = Math.floor((index / count) * source.length);
    return { ...source[sourceIndex], number: index + 1 };
  });
}

function createFillCells(target) {
  const cells = [];
  const step = 0.025;
  const bounds = target.reduce((result, point) => ({
    minU: Math.min(result.minU, point.u),
    maxU: Math.max(result.maxU, point.u),
    minV: Math.min(result.minV, point.v),
    maxV: Math.max(result.maxV, point.v)
  }), { minU: Infinity, maxU: -Infinity, minV: Infinity, maxV: -Infinity });

  for (let v = bounds.minV; v <= bounds.maxV; v += step) {
    for (let u = bounds.minU; u <= bounds.maxU; u += step) {
      const point = { u, v };
      if (!pointInPolygon(point, target)) continue;
      const zoneX = clamp(Math.floor((u - bounds.minU) / Math.max(0.001, bounds.maxU - bounds.minU) * 3), 0, 2);
      const zoneY = clamp(Math.floor((v - bounds.minV) / Math.max(0.001, bounds.maxV - bounds.minV) * 3), 0, 2);
      cells.push({ u, v, zone: zoneY * 3 + zoneX, painted: false, color: null });
    }
  }
  return cells;
}

function createState(mode, options = {}) {
  const level = Number(options.level) || 1;
  const shape = options.shape || 'star';
  const target = mode === 'trace' || mode === 'fill' ? makeShapeUnits(shape, level, mode) : [];
  const state = {
    mode,
    level,
    shape,
    color: mode === 'fill' ? '#7b4de1' : '#2567dd',
    brushSize: mode === 'fill' ? 10 : 5,
    eraser: false,
    strokes: [],
    redoStack: [],
    activeStroke: null,
    startedAt: null,
    startedPerformance: null,
    captureStartedContext: null,
    elapsedMs: 0,
    runningSince: null,
    lastStrokeEnd: null,
    lastCapturedTimestamp: 0,
    completed: false,
    completedAt: null,
    deviceTypes: new Set(),
    sensorStats: createSensorStats(),
    nextStrokeId: 1,
    rawData: {
      penMotion: [],
      taskInteraction: [],
      events: []
    },
    dot: mode === 'dot' ? {
      points: makeDotUnits(level),
      current: 0,
      segments: [],
      activePath: null,
      attempts: 0,
      correctAttempts: 0,
      errors: []
    } : null,
    trace: mode === 'trace' ? {
      target,
      startErrors: 0,
      lastTargetIndex: null
    } : null,
    fill: mode === 'fill' ? {
      target,
      cells: createFillCells(target)
    } : null
  };
  return state;
}

function currentElapsed(state = activeState) {
  if (!state) return 0;
  const timerElapsed = state.elapsedMs + (state.runningSince ? performance.now() - state.runningSince : 0);
  return Math.max(timerElapsed, state.lastCapturedTimestamp || 0);
}

function captureTimestamp(state, value) {
  const timestamp = Number.isFinite(value) ? Math.max(0, value) : currentElapsed(state);
  state.lastCapturedTimestamp = Math.max(state.lastCapturedTimestamp || 0, timestamp);
  return round(timestamp, 2);
}

function recordEvent(state, eventType, metadata = null, timestamp = currentElapsed(state)) {
  state.rawData.events.push({
    event_type: eventType,
    timestamp: captureTimestamp(state, timestamp),
    metadata
  });
}

function recordPenMotion(state, point, penState) {
  const previous = state.rawData.penMotion[state.rawData.penMotion.length - 1];
  const timestamp = captureTimestamp(state, point.activityTimeMs);
  let instantaneousVelocity = null;
  let instantaneousAcceleration = null;
  let instantaneousTaskVelocity = null;
  let instantaneousTaskAcceleration = null;

  if (
    penState === 'pen_down'
    && previous?.pen_state === 'pen_down'
    && previous.stroke_id === point.strokeId
  ) {
    const durationSeconds = (timestamp - previous.timestamp) / 1000;
    if (durationSeconds > 0) {
      instantaneousVelocity = Math.hypot(point.x - previous.x, point.y - previous.y) / durationSeconds;
      instantaneousTaskVelocity = Math.hypot(point.u - previous.task_x, point.v - previous.task_y) / durationSeconds;
      if (Number.isFinite(previous.instantaneous_pen_velocity_px_per_second)) {
        instantaneousAcceleration = (instantaneousVelocity - previous.instantaneous_pen_velocity_px_per_second) / durationSeconds;
      }
      if (Number.isFinite(previous.instantaneous_pen_velocity_task_units_per_second)) {
        instantaneousTaskAcceleration = (instantaneousTaskVelocity - previous.instantaneous_pen_velocity_task_units_per_second) / durationSeconds;
      }
    }
  }

  accumulateSensorSample(state.sensorStats, { ...point, timestamp }, penState === 'pen_down');

  state.rawData.penMotion.push({
    timestamp,
    x: round(point.x, 3),
    y: round(point.y, 3),
    pressure: point.pressure == null ? null : round(point.pressure, 4),
    reported_pressure: point.reportedPressure == null ? null : round(point.reportedPressure, 4),
    pressure_source: point.pressureSource,
    pen_state: penState,
    tilt: point.tilt == null ? null : round(point.tilt, 2),
    tilt_x: point.tiltX == null ? null : round(point.tiltX, 2),
    tilt_y: point.tiltY == null ? null : round(point.tiltY, 2),
    altitude_angle_radians: point.altitudeAngle == null ? null : round(point.altitudeAngle, 6),
    azimuth_angle_radians: point.azimuthAngle == null ? null : round(point.azimuthAngle, 6),
    twist_degrees: point.twist == null ? null : round(point.twist, 2),
    tangential_pressure: point.tangentialPressure == null ? null : round(point.tangentialPressure, 4),
    contact_width: point.contactWidth == null ? null : round(point.contactWidth, 3),
    contact_height: point.contactHeight == null ? null : round(point.contactHeight, 3),
    pointer_type: point.pointerType,
    is_primary: point.isPrimary,
    synthetic: Boolean(point.synthetic),
    buttons: point.buttons,
    stroke_id: Number.isInteger(point.strokeId) ? point.strokeId : null,
    normalized_x: round(point.nx, 6),
    normalized_y: round(point.ny, 6),
    task_x: round(point.u, 6),
    task_y: round(point.v, 6),
    instantaneous_pen_velocity_px_per_second: Number.isFinite(instantaneousVelocity)
      ? round(instantaneousVelocity, 3)
      : null,
    instantaneous_pen_acceleration_px_per_second2: Number.isFinite(instantaneousAcceleration)
      ? round(instantaneousAcceleration, 3)
      : null,
    instantaneous_pen_velocity_task_units_per_second: Number.isFinite(instantaneousTaskVelocity)
      ? round(instantaneousTaskVelocity, 6)
      : null,
    instantaneous_pen_acceleration_task_units_per_second2: Number.isFinite(instantaneousTaskAcceleration)
      ? round(instantaneousTaskAcceleration, 6)
      : null
  });
}

function boundaryDistanceForPoint(state, point, interaction) {
  if (state.mode === 'trace') {
    return Number.isFinite(point.deviationUnit)
      ? point.deviationUnit
      : nearestTargetPoint(point, state.trace.target).distance;
  }
  if (state.mode === 'fill') {
    return Number.isFinite(point.boundaryDistanceUnit)
      ? point.boundaryDistanceUnit
      : distanceToBoundary(point, state.fill.target);
  }
  if (state.mode === 'dot' && interaction) {
    const start = state.dot.points[interaction.from];
    const end = state.dot.points[interaction.expected];
    if (start && end) return pointSegmentDistance(point, start, end, ['u', 'v']);
  }
  return null;
}

function recordTaskInteractionPoint(state, point, interaction, phase = 'sample') {
  const boundaryDistance = boundaryDistanceForPoint(state, point, interaction);
  const timestamp = captureTimestamp(state, point.activityTimeMs);
  state.rawData.taskInteraction.push({
    timestamp,
    boundary_distance: Number.isFinite(boundaryDistance) ? round(boundaryDistance, 6) : null,
    pause_start: null,
    pause_end: null,
    stroke_id: Number.isInteger(interaction?.id) ? interaction.id : null,
    stroke_start: phase === 'start' ? timestamp : null,
    stroke_end: phase === 'end' ? timestamp : null,
    fill_pixel_map: null
  });
}

function recordPauseInteraction(state, endTimestamp, durationMs, strokeId = null) {
  if (!Number.isFinite(durationMs) || durationMs < PAUSE_THRESHOLD_MS) return;
  const pauseEnd = Math.max(0, endTimestamp);
  state.rawData.taskInteraction.push({
    timestamp: captureTimestamp(state, pauseEnd),
    boundary_distance: null,
    pause_start: round(Math.max(0, pauseEnd - durationMs), 2),
    pause_end: round(pauseEnd, 2),
    stroke_id: Number.isInteger(strokeId) ? strokeId : null,
    stroke_start: null,
    stroke_end: null,
    fill_pixel_map: null
  });
}

function startTimer(state) {
  if (!state.startedAt) {
    state.startedAt = new Date().toISOString();
    state.startedPerformance = performance.now();
    state.captureStartedContext = {
      canvasCssWidthPx: round(canvasSize.width, 2),
      canvasCssHeightPx: round(canvasSize.height, 2),
      devicePixelRatio: canvasSize.dpr
    };
    recordEvent(state, 'task_start', { mode: state.mode }, 0);
  }
  if (!state.runningSince && !state.completed) state.runningSince = performance.now();
}

function pauseTimer(state) {
  if (!state?.runningSince) return;
  state.elapsedMs += performance.now() - state.runningSince;
  state.runningSince = null;
}

function beginInteraction(state, pointerType, point = null) {
  startTimer(state);
  state.deviceTypes.add(pointerType || 'unknown');
  return Number.isFinite(point?.pauseBeforeMs) ? point.pauseBeforeMs : 0;
}

function beginCapturedContact(state, pointerType, point, strokeId) {
  startTimer(state);
  state.deviceTypes.add(pointerType || 'unknown');
  const pauseBeforeMs = state.lastStrokeEnd == null
    ? 0
    : Math.max(0, point.activityTimeMs - state.lastStrokeEnd);
  if (pauseBeforeMs >= PAUSE_THRESHOLD_MS) {
    recordPauseInteraction(state, point.activityTimeMs, pauseBeforeMs, strokeId);
  }
  state.lastStrokeEnd = null;
  point.pauseBeforeMs = pauseBeforeMs;
  return pauseBeforeMs;
}

function completeActivity(state, automatic = false) {
  if (!state || state.completed) return;
  pauseTimer(state);
  state.completed = true;
  state.completedAt = new Date().toISOString();
  const completionTimestamp = currentElapsed(state);
  if (state.mode === 'fill') {
    recordEvent(state, 'fill_completed', { automatic }, completionTimestamp);
  } else if (state.mode !== 'free') {
    recordEvent(state, 'shape_completed', { automatic }, completionTimestamp);
  }
  recordEvent(state, 'task_end', { automatic, status: 'completed' }, completionTimestamp);
  showToast(automatic ? 'Activity complete — well done.' : 'Activity saved in this session.', 'success');
  scheduleRender(true);
}

function resizeCanvasElement(element, elementContext) {
  const rect = element.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  element.width = Math.max(1, Math.round(rect.width * dpr));
  element.height = Math.max(1, Math.round(rect.height * dpr));
  elementContext.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { width: rect.width, height: rect.height, dpr };
}

function setupCanvases() {
  if (!$('activityView').hidden) {
    canvasSize = resizeCanvasElement(canvas, context);
    inkCanvas.width = Math.max(1, Math.round(canvasSize.width * canvasSize.dpr));
    inkCanvas.height = Math.max(1, Math.round(canvasSize.height * canvasSize.dpr));
    inkContext.setTransform(canvasSize.dpr, 0, 0, canvasSize.dpr, 0, 0);
    rebuildInkLayer();
    if (activeState?.mode === 'fill') rebuildFillCoverage(activeState);
  }
  if (!$('medicalView').hidden) {
    previewSize = resizeCanvasElement(previewCanvas, previewContext);
  }
  renderNow();
}

function unitToCanvas(point, size = canvasSize) {
  const scale = Math.min(size.width, size.height);
  return {
    x: size.width / 2 + point.u * scale,
    y: size.height / 2 + point.v * scale
  };
}

function storedPointToCanvas(point, stroke, size = canvasSize) {
  if (stroke.coordinateSpace === 'unit') return unitToCanvas(point, size);
  return { x: point.nx * size.width, y: point.ny * size.height };
}

function eventPoint(event, state, isContact = true) {
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const scale = Math.min(rect.width, rect.height) || 1;
  const pointerType = normalizedPointerType(event.pointerType);
  const reportedPressure = Number.isFinite(event.pressure) ? clamp(event.pressure, 0, 1) : null;
  const pressure = pointerType === 'pen' || pointerType === 'touch' ? reportedPressure : null;
  const pressureSource = pressure == null ? null : 'pointer_event';
  const tiltX = pointerType === 'pen' && Number.isFinite(event.tiltX) ? clamp(event.tiltX, -90, 90) : null;
  const tiltY = pointerType === 'pen' && Number.isFinite(event.tiltY) ? clamp(event.tiltY, -90, 90) : null;
  const nativeAltitude = pointerType === 'pen' && Number.isFinite(event.altitudeAngle)
    ? clamp(event.altitudeAngle, 0, Math.PI / 2)
    : null;
  const fallbackAltitude = altitudeFromTilt(tiltX, tiltY);
  const axesContainTilt = Math.abs(tiltX || 0) > 0.1 || Math.abs(tiltY || 0) > 0.1;
  const altitudeAngle = nativeAltitude != null
    && !(axesContainTilt && Math.abs(nativeAltitude - Math.PI / 2) <= 0.002)
    ? nativeAltitude
    : fallbackAltitude ?? nativeAltitude;
  const azimuthAngle = pointerType === 'pen' && Number.isFinite(event.azimuthAngle)
    ? clamp(event.azimuthAngle, 0, Math.PI * 2)
    : null;
  const tilt = altitudeAngle == null ? null : clamp(90 - altitudeAngle * 180 / Math.PI, 0, 90);
  let candidateTimestamp = Number.isFinite(event.timeStamp) ? event.timeStamp : performance.now();
  if (candidateTimestamp > 1e12 && Number.isFinite(performance.timeOrigin)) {
    candidateTimestamp -= performance.timeOrigin;
  }
  const eventTimestamp = Math.abs(candidateTimestamp - performance.now()) < 60000
    ? candidateTimestamp
    : performance.now();
  const activityTimeMs = state.runningSince
    ? state.elapsedMs + Math.max(0, eventTimestamp - state.runningSince)
    : state.elapsedMs;
  return {
    x,
    y,
    nx: rect.width ? x / rect.width : 0,
    ny: rect.height ? y / rect.height : 0,
    u: (x - rect.width / 2) / scale,
    v: (y - rect.height / 2) / scale,
    t: eventTimestamp,
    activityTimeMs,
    pointerType,
    isPrimary: event.isPrimary !== false,
    synthetic: false,
    buttons: Number.isFinite(event.buttons) ? event.buttons : isContact ? 1 : 0,
    isContact,
    reportedPressure,
    pressure,
    pressureSource,
    tilt,
    tiltX,
    tiltY,
    altitudeAngle,
    azimuthAngle,
    twist: pointerType === 'pen' && Number.isFinite(event.twist) ? clamp(event.twist, 0, 359) : null,
    tangentialPressure: pointerType === 'pen' && Number.isFinite(event.tangentialPressure)
      ? clamp(event.tangentialPressure, -1, 1)
      : null,
    contactWidth: Number.isFinite(event.width) ? Math.max(0, event.width) : null,
    contactHeight: Number.isFinite(event.height) ? Math.max(0, event.height) : null,
    speed: null,
    acceleration: null,
    jerk: null
  };
}

function appendPoint(stroke, point, state = activeState) {
  const previous = stroke.points[stroke.points.length - 1];
  if (previous && point.isContact !== false) {
    const gapMs = point.t - previous.t;
    if (gapMs >= PAUSE_THRESHOLD_MS) {
      stroke.inStrokePauses.push(gapMs);
      recordPauseInteraction(state, point.activityTimeMs, gapMs, stroke.id);
    }
    const dt = Math.max(0.001, gapMs / 1000);
    const segmentDistance = Math.hypot(point.x - previous.x, point.y - previous.y);
    point.speed = segmentDistance / dt;
    if (Number.isFinite(previous.speed)) {
      point.acceleration = (point.speed - previous.speed) / dt;
      if (Number.isFinite(previous.acceleration)) point.jerk = (point.acceleration - previous.acceleration) / dt;
    }
  }
  stroke.points.push(point);
  return previous;
}

function pressureWidthFactor(point, fallbackPoint = null) {
  const pressure = point?.isContact === false ? fallbackPoint?.pressure : point?.pressure;
  return Number.isFinite(pressure) ? 0.45 + clamp(pressure, 0, 1) * 1.15 : 1;
}

function drawInkDot(targetContext, stroke, point, size = canvasSize) {
  const mapped = storedPointToCanvas(point, stroke, size);
  const lineWidth = stroke.coordinateSpace === 'unit'
    ? stroke.sizeUnit * Math.min(size.width, size.height)
    : stroke.size;
  const pressureFactor = pressureWidthFactor(point);
  targetContext.save();
  targetContext.globalCompositeOperation = stroke.eraser ? 'destination-out' : 'source-over';
  targetContext.fillStyle = stroke.color;
  targetContext.beginPath();
  targetContext.arc(mapped.x, mapped.y, Math.max(1.5, lineWidth * pressureFactor / 2), 0, Math.PI * 2);
  targetContext.fill();
  targetContext.restore();
}

function drawInkSegment(targetContext, stroke, start, end, size = canvasSize) {
  const from = storedPointToCanvas(start, stroke, size);
  const to = storedPointToCanvas(end, stroke, size);
  const baseWidth = stroke.coordinateSpace === 'unit'
    ? stroke.sizeUnit * Math.min(size.width, size.height)
    : stroke.size;
  const pressureFactor = pressureWidthFactor(end, start);
  targetContext.save();
  targetContext.globalCompositeOperation = stroke.eraser ? 'destination-out' : 'source-over';
  targetContext.strokeStyle = stroke.color;
  targetContext.lineWidth = Math.max(1, baseWidth * pressureFactor);
  targetContext.lineCap = 'round';
  targetContext.lineJoin = 'round';
  targetContext.beginPath();
  targetContext.moveTo(from.x, from.y);
  targetContext.lineTo(to.x, to.y);
  targetContext.stroke();
  targetContext.restore();
}

function drawStroke(targetContext, stroke, size = canvasSize) {
  if (!stroke.points.length) return;
  if (stroke.points.length === 1) {
    drawInkDot(targetContext, stroke, stroke.points[0], size);
    return;
  }
  for (let i = 1; i < stroke.points.length; i++) {
    drawInkSegment(targetContext, stroke, stroke.points[i - 1], stroke.points[i], size);
  }
}

function rebuildInkLayer() {
  if (!activeState) return;
  inkContext.clearRect(0, 0, canvasSize.width, canvasSize.height);
  activeState.strokes.forEach(stroke => drawStroke(inkContext, stroke));
  if (activeState.activeStroke) drawStroke(inkContext, activeState.activeStroke);
}

function drawTargetPath(targetContext, target, size, options = {}) {
  if (!target.length) return;
  targetContext.save();
  targetContext.strokeStyle = options.color || '#a9b4c5';
  targetContext.lineWidth = options.width || 2;
  targetContext.lineCap = 'round';
  targetContext.lineJoin = 'round';
  targetContext.setLineDash(options.dash || []);
  targetContext.globalAlpha = options.alpha ?? 1;
  targetContext.beginPath();
  target.forEach((point, index) => {
    const mapped = unitToCanvas(point, size);
    if (!index) targetContext.moveTo(mapped.x, mapped.y);
    else targetContext.lineTo(mapped.x, mapped.y);
  });
  if (options.close !== false) targetContext.closePath();
  if (options.fill) {
    targetContext.fillStyle = options.fill;
    targetContext.fill();
  }
  targetContext.stroke();
  targetContext.restore();
}

function drawDotPath(targetContext, path, color, width = 3, alpha = 1) {
  if (!path?.length) return;
  targetContext.save();
  targetContext.strokeStyle = color;
  targetContext.globalAlpha = alpha;
  targetContext.lineWidth = width;
  targetContext.lineCap = 'round';
  targetContext.lineJoin = 'round';
  targetContext.beginPath();
  path.forEach((point, index) => {
    const mapped = unitToCanvas(point);
    if (!index) targetContext.moveTo(mapped.x, mapped.y);
    else targetContext.lineTo(mapped.x, mapped.y);
  });
  targetContext.stroke();
  targetContext.restore();
}

function drawDotScene() {
  const dot = activeState.dot;
  dot.segments.forEach(segment => drawDotPath(context, segment.points, '#286ee8', 3.2));
  if (dot.activePath) drawDotPath(context, dot.activePath.points, '#f3a510', 2.5, .85);

  const scale = Math.min(canvasSize.width, canvasSize.height);
  const radius = clamp(scale * 0.027, 13, 19);
  dot.points.forEach((point, index) => {
    const mapped = unitToCanvas(point);
    const isVisited = index < dot.current;
    const isNext = index === dot.current || (!dot.current && index === 0);
    context.save();
    if (isNext) {
      context.fillStyle = 'rgba(245, 162, 11, .13)';
      context.beginPath();
      context.arc(mapped.x, mapped.y, radius + 8, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = isNext ? '#f5a20b' : isVisited ? '#286ee8' : '#263650';
    context.beginPath();
    context.arc(mapped.x, mapped.y, isVisited || isNext ? radius : radius * .48, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = isVisited || isNext ? '#fff' : '#263650';
    context.font = `700 ${isVisited || isNext ? 11 : 10}px "DM Sans", sans-serif`;
    context.textAlign = isVisited || isNext ? 'center' : 'right';
    context.textBaseline = isVisited || isNext ? 'middle' : 'alphabetic';
    if (isVisited || isNext) context.fillText(String(index + 1), mapped.x, mapped.y + .5);
    else context.fillText(String(index + 1), mapped.x - radius * .7, mapped.y + 4);
    context.restore();
  });
}

function traceVisitedIndices(state) {
  const indices = new Set();
  state.strokes.forEach(stroke => stroke.visited?.forEach(index => indices.add(index)));
  if (state.activeStroke?.visited) state.activeStroke.visited.forEach(index => indices.add(index));
  return indices;
}

function drawTraceScene() {
  const target = activeState.trace.target;
  drawTargetPath(context, target, canvasSize, { color: '#aeb8c8', width: 2.4, dash: [5, 8] });
  const visited = traceVisitedIndices(activeState);
  if (visited.size) {
    context.save();
    context.strokeStyle = '#12a66a';
    context.lineWidth = 4;
    context.lineCap = 'round';
    context.globalAlpha = .25;
    for (let i = 0; i < target.length; i++) {
      if (!visited.has(i)) continue;
      const a = unitToCanvas(target[i]);
      const b = unitToCanvas(target[(i + 1) % target.length]);
      context.beginPath();
      context.moveTo(a.x, a.y);
      context.lineTo(b.x, b.y);
      context.stroke();
    }
    context.restore();
  }
  context.drawImage(inkCanvas, 0, 0, canvas.width, canvas.height, 0, 0, canvasSize.width, canvasSize.height);
  const start = unitToCanvas(target[0]);
  context.save();
  context.fillStyle = 'rgba(18, 166, 106, .15)';
  context.beginPath();
  context.arc(start.x, start.y, 15, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#12a66a';
  context.beginPath();
  context.arc(start.x, start.y, 6, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function drawFillScene() {
  const target = activeState.fill.target;
  drawTargetPath(context, target, canvasSize, {
    color: 'rgba(123, 77, 225, .25)',
    width: 1,
    fill: 'rgba(123, 77, 225, .025)'
  });
  context.drawImage(inkCanvas, 0, 0, canvas.width, canvas.height, 0, 0, canvasSize.width, canvasSize.height);
  const boundaryWidth = [7, 5, 3][activeState.level - 1] || 5;
  drawTargetPath(context, target, canvasSize, { color: '#6d35be', width: boundaryWidth });
}

function drawFreeScene() {
  context.drawImage(inkCanvas, 0, 0, canvas.width, canvas.height, 0, 0, canvasSize.width, canvasSize.height);
}

function redrawCanvas() {
  context.clearRect(0, 0, canvasSize.width, canvasSize.height);
  if (activeMode === 'dot') drawDotScene();
  else if (activeMode === 'trace') drawTraceScene();
  else if (activeMode === 'fill') drawFillScene();
  else drawFreeScene();
}

function renderPreviewTarget(target, options = {}) {
  const scale = Math.min(previewSize.width, previewSize.height) * 1.1;
  const previewTarget = target.map(point => ({
    u: point.u * scale / Math.min(previewSize.width, previewSize.height),
    v: point.v * scale / Math.min(previewSize.width, previewSize.height)
  }));
  drawTargetPath(previewContext, previewTarget, previewSize, options);
}

function scaledPreviewStroke(stroke) {
  return {
    ...stroke,
    sizeUnit: stroke.sizeUnit * 1.1,
    points: stroke.points.map(point => ({
      ...point,
      u: point.u * 1.1,
      v: point.v * 1.1
    }))
  };
}

function clipPreviewToTarget(target) {
  previewContext.beginPath();
  target.forEach((point, index) => {
    const mapped = unitToCanvas({ u: point.u * 1.1, v: point.v * 1.1 }, previewSize);
    if (!index) previewContext.moveTo(mapped.x, mapped.y);
    else previewContext.lineTo(mapped.x, mapped.y);
  });
  previewContext.closePath();
  previewContext.clip();
}

function drawPreview() {
  previewContext.clearRect(0, 0, previewSize.width, previewSize.height);
  if (activeMode === 'dot') {
    renderPreviewTarget(activeState.dot.points, { color: '#9eacc0', width: 1.5, dash: [4, 5] });
    const completed = activeState.dot.current;
    if (completed > 1) {
      const path = activeState.dot.points.slice(0, completed).map(point => ({
        u: point.u * 1.1,
        v: point.v * 1.1
      }));
      previewContext.save();
      previewContext.strokeStyle = '#286ee8';
      previewContext.lineWidth = 2.5;
      previewContext.lineCap = 'round';
      previewContext.beginPath();
      path.forEach((point, index) => {
        const mapped = unitToCanvas(point, previewSize);
        if (!index) previewContext.moveTo(mapped.x, mapped.y);
        else previewContext.lineTo(mapped.x, mapped.y);
      });
      previewContext.stroke();
      previewContext.restore();
    }
    return;
  }

  if (activeMode === 'trace') {
    renderPreviewTarget(activeState.trace.target, { color: '#a9b5c5', width: 1.6, dash: [4, 5] });
    strokesForAnalysis(activeState).forEach(stroke => drawStroke(previewContext, scaledPreviewStroke(stroke), previewSize));
    return;
  }

  if (activeMode === 'fill') {
    const analysis = calculateFillAnalysis(activeState);
    renderPreviewTarget(activeState.fill.target, {
      color: '#9f78df',
      width: 1.5,
      fill: `rgba(123, 77, 225, ${.03 + analysis.fillDensity / 100 * .08})`
    });
    previewContext.save();
    clipPreviewToTarget(activeState.fill.target);
    strokesForAnalysis(activeState).forEach(stroke => drawStroke(previewContext, scaledPreviewStroke(stroke), previewSize));
    previewContext.restore();
    renderPreviewTarget(activeState.fill.target, { color: '#8f59d7', width: 1.6 });
    return;
  }

  strokesForAnalysis(activeState).forEach(stroke => {
    const scaledStroke = {
      ...stroke,
      size: Math.max(1, stroke.size * previewSize.width / Math.max(1, canvasSize.width)),
      points: stroke.points.map(point => ({ ...point }))
    };
    drawStroke(previewContext, scaledStroke, previewSize);
  });
}

function nearestTargetPoint(point, target) {
  let nearestIndex = 0;
  let minimum = Infinity;
  target.forEach((targetPoint, index) => {
    const currentDistance = Math.hypot(point.u - targetPoint.u, point.v - targetPoint.v);
    if (currentDistance < minimum) {
      minimum = currentDistance;
      nearestIndex = index;
    }
  });
  return { index: nearestIndex, distance: minimum };
}

function shortestIndexDifference(from, to, length) {
  let difference = to - from;
  if (difference > length / 2) difference -= length;
  if (difference < -length / 2) difference += length;
  return difference;
}

function traceTolerance(level) {
  return [0.040, 0.029, 0.021][level - 1] || 0.04;
}

function markTracePoint(stroke, point, state) {
  const target = state.trace.target;
  const nearest = nearestTargetPoint(point, target);
  point.targetIndex = nearest.index;
  point.deviationUnit = nearest.distance;
  const tolerance = traceTolerance(state.level);
  const previous = stroke.points.length > 1 ? stroke.points[stroke.points.length - 2] : null;
  if (!previous) {
    stroke.offTrack = nearest.distance > tolerance * 1.55;
    if (stroke.offTrack && !stroke.eraser) {
      stroke.errors += 1;
      recordEvent(state, 'boundary_violation', {
        module: 'tracing',
        stroke_id: stroke.id,
        distance_task_units: round(nearest.distance, 6),
        tolerance_task_units: tolerance
      }, point.activityTimeMs);
    }
    return;
  }

  const movement = Math.hypot(point.u - previous.u, point.v - previous.v);
  if (movement < 0.0015) return;
  const steps = Math.max(1, Math.ceil(movement / Math.max(0.003, tolerance * .55)));
  let cursorIndex = Number.isInteger(previous.targetIndex)
    ? previous.targetIndex
    : nearestTargetPoint(previous, target).index;
  let segmentValid = true;
  const coveredIndices = new Set();
  for (let step = 1; step <= steps; step++) {
    const ratio = step / steps;
    const sample = {
      u: previous.u + (point.u - previous.u) * ratio,
      v: previous.v + (point.v - previous.v) * ratio
    };
    const sampleNearest = nearestTargetPoint(sample, target);
    stroke.interpolatedDeviations.push(sampleNearest.distance);
    const difference = shortestIndexDifference(cursorIndex, sampleNearest.index, target.length);
    if (sampleNearest.distance > tolerance * 1.55 || Math.abs(difference) > 12) {
      segmentValid = false;
      continue;
    }
    if (difference) {
      const direction = Math.sign(difference);
      for (let offset = 0; offset <= Math.abs(difference); offset++) {
        coveredIndices.add((cursorIndex + direction * offset + target.length) % target.length);
      }
    }
    cursorIndex = sampleNearest.index;
  }

  if (segmentValid && coveredIndices.size) {
    coveredIndices.forEach(index => stroke.visited.add(index));
    state.trace.lastTargetIndex = nearest.index;
    stroke.offTrack = false;
  } else if (!segmentValid && !stroke.eraser && !stroke.offTrack) {
    stroke.errors += 1;
    stroke.offTrack = true;
    recordEvent(state, 'boundary_violation', {
      module: 'tracing',
      stroke_id: stroke.id,
      distance_task_units: round(nearest.distance, 6),
      tolerance_task_units: tolerance
    }, point.activityTimeMs);
  } else if (segmentValid) {
    stroke.offTrack = false;
  }
}

function registerFillPoint(stroke, point, state) {
  if (stroke.eraser) return;
  const inside = pointInPolygon(point, state.fill.target);
  const boundaryDistance = distanceToBoundary(point, state.fill.target);
  point.boundaryDistanceUnit = boundaryDistance;
  const crossing = !inside || boundaryDistance < stroke.sizeUnit / 2;
  stroke.totalSamples += 1;
  if (inside && !crossing) stroke.insideSamples += 1;
  if (crossing && !stroke.outside) {
    stroke.violations += 1;
    stroke.outside = true;
    recordEvent(state, 'boundary_violation', {
      module: 'color_filling',
      stroke_id: stroke.id,
      inside,
      distance_task_units: round(boundaryDistance, 6)
    }, point.activityTimeMs);
  } else if (!crossing) {
    stroke.outside = false;
  }
}

function registerFillSegment(stroke, start, end, state) {
  const segmentLength = Math.hypot(end.u - start.u, end.v - start.v);
  const sampleSpacing = Math.max(0.0035, stroke.sizeUnit / 3);
  const steps = Math.max(1, Math.ceil(segmentLength / sampleSpacing));
  for (let step = 1; step <= steps; step++) {
    const ratio = step / steps;
    registerFillPoint(stroke, {
      u: start.u + (end.u - start.u) * ratio,
      v: start.v + (end.v - start.v) * ratio,
      activityTimeMs: start.activityTimeMs + (end.activityTimeMs - start.activityTimeMs) * ratio
    }, state);
  }
}

function applyStrokePartToFillCells(state, stroke, start, end = start) {
  const radius = Math.max(0.005, stroke.sizeUnit / 2);
  state.fill.cells.forEach(cell => {
    if (pointSegmentDistance(cell, start, end, ['u', 'v']) <= radius) {
      cell.painted = !stroke.eraser;
      cell.color = stroke.eraser ? null : stroke.color;
    }
  });
}

function rebuildFillCoverage(state) {
  if (!state.fill) return;
  state.fill.cells = createFillCells(state.fill.target);
  strokesForAnalysis(state).forEach(stroke => {
    if (!stroke.points.length) return;
    if (stroke.points.length === 1) {
      applyStrokePartToFillCells(state, stroke, stroke.points[0]);
      return;
    }
    for (let i = 1; i < stroke.points.length; i++) {
      applyStrokePartToFillCells(state, stroke, stroke.points[i - 1], stroke.points[i]);
    }
  });
}

function makeStroke(state, point, pointerType, pauseBeforeMs) {
  const coordinateSpace = state.mode === 'free' ? 'normalized' : 'unit';
  const scale = Math.min(canvasSize.width, canvasSize.height) || 1;
  return {
    id: Number.isInteger(point.strokeId) ? point.strokeId : state.nextStrokeId++,
    mode: state.mode,
    coordinateSpace,
    color: state.mode === 'trace' ? '#12a66a' : state.color,
    size: state.mode === 'trace' ? 4 : state.brushSize,
    sizeUnit: (state.mode === 'trace' ? 4 : state.brushSize) / scale,
    eraser: state.mode === 'trace' ? false : state.eraser,
    pointerType,
    cancelled: false,
    cancelReason: null,
    pauseBeforeMs,
    inStrokePauses: [],
    points: [point],
    errors: 0,
    violations: 0,
    totalSamples: 0,
    insideSamples: 0,
    visited: new Set(),
    interpolatedDeviations: [],
    offTrack: false,
    outside: false
  };
}

function hitRadiusUnits() {
  return clamp(Math.min(canvasSize.width, canvasSize.height) * 0.04, 23, 34)
    / Math.max(1, Math.min(canvasSize.width, canvasSize.height));
}

function dotPointerDown(event, point) {
  const state = activeState;
  const dot = state.dot;
  const pauseBeforeMs = beginInteraction(state, point.pointerType, point);
  if (dot.current >= dot.points.length) return;
  const startIndex = dot.current ? dot.current - 1 : 0;
  const nearest = nearestTargetPoint(point, dot.points);
  if (nearest.index !== startIndex || nearest.distance > hitRadiusUnits()) {
    dot.attempts += 1;
    dot.errors.push({
      type: 'wrong start',
      expected: startIndex + 1,
      actual: nearest.distance <= hitRadiusUnits() ? nearest.index + 1 : null,
      activityTimeMs: round(currentElapsed(state)),
      pauseDurationsMs: pauseBeforeMs ? [round(pauseBeforeMs)] : []
    });
    recordEvent(state, 'wrong_sequence', {
      reason: 'wrong_start',
      expected_dot: startIndex + 1,
      actual_dot: nearest.distance <= hitRadiusUnits() ? nearest.index + 1 : null,
      stroke_id: point.strokeId
    });
    state.lastStrokeEnd = currentElapsed(state);
    showToast(`Start from dot ${startIndex + 1}.`, 'error');
    scheduleRender(true);
    return;
  }

  if (dot.current === 0) dot.current = 1;
  dot.activePath = {
    id: Number.isInteger(point.strokeId) ? point.strokeId : state.nextStrokeId++,
    pointerType: point.pointerType,
    from: startIndex,
    expected: dot.current,
    pauseBeforeMs,
    inStrokePauses: [],
    points: [{ ...point }]
  };
}

function dotPointerMove(point) {
  const path = activeState.dot.activePath;
  if (!path) return;
  const previous = path.points[path.points.length - 1];
  if (!previous || Math.hypot(point.u - previous.u, point.v - previous.v) > 0.0015) appendPoint(path, point);
}

function dotPointerUp(point, cancelled = false) {
  const state = activeState;
  const dot = state.dot;
  const path = dot.activePath;
  if (!path) return;
  const lastPoint = path.points[path.points.length - 1];
  if (!lastPoint || Math.hypot(point.x - lastPoint.x, point.y - lastPoint.y) > 0.5) appendPoint(path, point);
  else if (point.t - lastPoint.t >= PAUSE_THRESHOLD_MS) {
    const pauseDuration = point.t - lastPoint.t;
    path.inStrokePauses.push(pauseDuration);
    recordPauseInteraction(state, point.activityTimeMs, pauseDuration, path.id);
  }
  dot.activePath = null;
  state.lastStrokeEnd = currentElapsed(state);
  if (cancelled) {
    showToast('Connection cancelled.', 'error');
    scheduleRender(true);
    return;
  }

  const expectedIndex = path.expected;
  const target = dot.points[expectedIndex];
  const nearest = nearestTargetPoint(point, dot.points);
  dot.attempts += 1;
  if (target && nearest.index === expectedIndex && nearest.distance <= hitRadiusUnits()) {
    const from = dot.points[path.from];
    const deviations = path.points.map(sample => pointSegmentDistance(sample, from, target, ['u', 'v']));
    dot.segments.push({
      id: path.id,
      from: path.from + 1,
      to: expectedIndex + 1,
      points: path.points,
      averageDeviationUnit: average(deviations),
      pauseBeforeMs: path.pauseBeforeMs,
      inStrokePauses: path.inStrokePauses
    });
    dot.correctAttempts += 1;
    dot.current += 1;
    showToast(`Connected ${path.from + 1} → ${expectedIndex + 1}.`, 'success');
    if (dot.current >= dot.points.length) completeActivity(state, true);
  } else {
    const wrongConnection = {
      type: 'wrong connection',
      from: path.from + 1,
      expected: expectedIndex + 1,
      actual: nearest.distance <= hitRadiusUnits() ? nearest.index + 1 : null,
      activityTimeMs: round(currentElapsed(state)),
      pauseDurationsMs: [path.pauseBeforeMs, ...(path.inStrokePauses || [])]
        .filter(value => value >= PAUSE_THRESHOLD_MS)
        .map(value => round(value))
    };
    dot.errors.push(wrongConnection);
    recordEvent(state, 'wrong_sequence', {
      reason: 'wrong_connection',
      from_dot: wrongConnection.from,
      expected_dot: wrongConnection.expected,
      actual_dot: wrongConnection.actual,
      stroke_id: path.id
    }, point.activityTimeMs);
    const actualText = nearest.distance <= hitRadiusUnits() ? `dot ${nearest.index + 1}` : 'the open canvas';
    showToast(`Expected dot ${expectedIndex + 1}, not ${actualText}.`, 'error');
  }
  scheduleRender(true);
}

function drawingPointerDown(event, point) {
  const state = activeState;
  startTimer(state);
  state.deviceTypes.add(point.pointerType);

  if (state.mode === 'trace') {
    const target = state.trace.target;
    const nearest = nearestTargetPoint(point, target);
    const hasCoverage = Number.isInteger(state.trace.lastTargetIndex);
    const startsNearMarker = Math.hypot(point.u - target[0].u, point.v - target[0].v) <= traceTolerance(state.level) * 2.4;
    const startsNearBoundary = nearest.distance <= traceTolerance(state.level) * 2.4;
    const continuesFromLast = hasCoverage
      && Math.abs(shortestIndexDifference(state.trace.lastTargetIndex, nearest.index, target.length)) <= 12;
    if ((!hasCoverage && !startsNearMarker) || (hasCoverage && (!startsNearBoundary || !continuesFromLast))) {
      state.trace.startErrors += 1;
      recordEvent(state, 'boundary_violation', {
        module: 'tracing',
        reason: hasCoverage ? 'invalid_resume_point' : 'invalid_start_point',
        distance_task_units: round(nearest.distance, 6),
        stroke_id: point.strokeId
      }, point.activityTimeMs);
      showToast(hasCoverage ? 'Continue from where your last stroke ended.' : 'Begin at the green marker.', 'error');
      scheduleRender(true);
      return;
    }
  }

  const pauseBeforeMs = beginInteraction(state, point.pointerType, point);
  const stroke = makeStroke(state, point, point.pointerType, pauseBeforeMs);
  state.activeStroke = stroke;
  state.redoStack = [];
  if (state.mode === 'trace') markTracePoint(stroke, point, state);
  if (state.mode === 'fill') {
    registerFillPoint(stroke, point, state);
    applyStrokePartToFillCells(state, stroke, point);
  }
  drawInkDot(inkContext, stroke, point);
  if (state.mode === 'free') $('canvasEmpty').classList.add('fade');
  scheduleRender(true);
}

function drawingPointerMove(point) {
  const state = activeState;
  const stroke = state.activeStroke;
  if (!stroke) return;
  const previous = stroke.points[stroke.points.length - 1];
  if (previous && Math.hypot(point.x - previous.x, point.y - previous.y) < 0.5) return;
  appendPoint(stroke, point);
  if (state.mode === 'trace') markTracePoint(stroke, point, state);
  if (state.mode === 'fill') {
    registerFillSegment(stroke, previous, point, state);
    applyStrokePartToFillCells(state, stroke, previous, point);
  }
  drawInkSegment(inkContext, stroke, previous, point);
}

function drawingPointerUp(point, cancelled = false, cancelReason = null) {
  const state = activeState;
  const stroke = state.activeStroke;
  if (!stroke) return;
  const previous = stroke.points[stroke.points.length - 1];
  if (!cancelled && previous && Math.hypot(point.x - previous.x, point.y - previous.y) > 0.5) drawingPointerMove(point);
  else if (!cancelled && previous && point.t - previous.t >= PAUSE_THRESHOLD_MS) {
    const pauseDuration = point.t - previous.t;
    stroke.inStrokePauses.push(pauseDuration);
    recordPauseInteraction(state, point.activityTimeMs, pauseDuration, stroke.id);
  }
  stroke.cancelled = cancelled;
  stroke.cancelReason = cancelled ? cancelReason || 'pointer_cancelled' : null;
  state.activeStroke = null;
  state.lastStrokeEnd = currentElapsed(state);
  state.strokes.push(stroke);

  if (!cancelled && state.mode === 'trace') {
    const trace = calculateTraceAnalysis(state);
    if (trace.progress >= 94 && trace.boundaryAccuracy >= 60 && trace.shapeSimilarityPercent >= 65) completeActivity(state, true);
  }
  if (!cancelled && state.mode === 'fill') {
    const fill = calculateFillAnalysis(state);
    if (fill.fillDensity >= 90 && fill.coloringAccuracyPercent >= 55) completeActivity(state, true);
  }
  if (cancelled) showToast('Stroke ended early; captured points were kept.', '');
  scheduleRender(true);
}

function createContactCheckpoint(state) {
  return {
    state,
    penMotionLength: state.rawData.penMotion.length,
    taskInteractionLength: state.rawData.taskInteraction.length,
    eventLength: state.rawData.events.length,
    strokesLength: state.strokes.length,
    redoStack: [...state.redoStack],
    deviceTypes: new Set(state.deviceTypes),
    sensorStats: cloneSensorStats(state.sensorStats),
    nextStrokeId: state.nextStrokeId,
    startedAt: state.startedAt,
    startedPerformance: state.startedPerformance,
    captureStartedContext: state.captureStartedContext ? { ...state.captureStartedContext } : null,
    elapsedMs: state.elapsedMs,
    runningSince: state.runningSince,
    lastStrokeEnd: state.lastStrokeEnd,
    lastCapturedTimestamp: state.lastCapturedTimestamp,
    completed: state.completed,
    completedAt: state.completedAt,
    dot: state.dot ? {
      current: state.dot.current,
      attempts: state.dot.attempts,
      correctAttempts: state.dot.correctAttempts,
      errorsLength: state.dot.errors.length,
      segmentsLength: state.dot.segments.length
    } : null,
    trace: state.trace ? {
      startErrors: state.trace.startErrors,
      lastTargetIndex: state.trace.lastTargetIndex
    } : null
  };
}

function rollbackActiveTouchContact() {
  const checkpoint = activeContactCheckpoint;
  if (!checkpoint || checkpoint.state !== activeState || activePointerType !== 'touch') {
    abandonActiveInput('stylus_preempted_touch');
    return;
  }
  const state = checkpoint.state;
  const pointerId = activePointerId;
  state.rawData.penMotion.length = checkpoint.penMotionLength;
  state.rawData.taskInteraction.length = checkpoint.taskInteractionLength;
  state.rawData.events.length = checkpoint.eventLength;
  state.strokes.length = checkpoint.strokesLength;
  state.redoStack = checkpoint.redoStack;
  state.deviceTypes = new Set(checkpoint.deviceTypes);
  state.sensorStats = cloneSensorStats(checkpoint.sensorStats);
  state.nextStrokeId = checkpoint.nextStrokeId;
  state.startedAt = checkpoint.startedAt;
  state.startedPerformance = checkpoint.startedPerformance;
  state.captureStartedContext = checkpoint.captureStartedContext;
  state.elapsedMs = checkpoint.elapsedMs;
  state.runningSince = checkpoint.runningSince;
  state.lastStrokeEnd = checkpoint.lastStrokeEnd;
  state.lastCapturedTimestamp = checkpoint.lastCapturedTimestamp;
  state.completed = checkpoint.completed;
  state.completedAt = checkpoint.completedAt;
  state.activeStroke = null;
  if (state.dot && checkpoint.dot) {
    state.dot.current = checkpoint.dot.current;
    state.dot.attempts = checkpoint.dot.attempts;
    state.dot.correctAttempts = checkpoint.dot.correctAttempts;
    state.dot.errors.length = checkpoint.dot.errorsLength;
    state.dot.segments.length = checkpoint.dot.segmentsLength;
    state.dot.activePath = null;
  }
  if (state.trace && checkpoint.trace) {
    state.trace.startErrors = checkpoint.trace.startErrors;
    state.trace.lastTargetIndex = checkpoint.trace.lastTargetIndex;
  }
  activePointerId = null;
  activePointerType = null;
  activeContactStrokeId = null;
  activeContactLastPoint = null;
  activeContactCheckpoint = null;
  try {
    if (pointerId !== null && canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId);
  } catch (_) {
    // The rejected touch may already have lost capture.
  }
  if (state.mode === 'fill') rebuildFillCoverage(state);
  rebuildInkLayer();
  if (state.mode === 'free') $('canvasEmpty').classList.toggle('fade', state.strokes.length > 0);
  scheduleRender(true);
}

function handlePointerDown(event) {
  const pointerType = normalizedPointerType(event.pointerType);
  const now = performance.now();
  if (pointerType === 'pen') lastPenInputAt = now;
  if (pointerType === 'touch' && (event.isPrimary === false || now - lastPenInputAt < PEN_TOUCH_GUARD_MS)) return;
  if (activePointerId !== null) {
    if (pointerType === 'pen' && activePointerType === 'touch') rollbackActiveTouchContact();
    else return;
  }
  if (pointerType === 'mouse' && event.button !== 0) return;
  event.preventDefault();
  if (activeState.completed) {
    showToast('Reset the activity to begin again.', '');
    return;
  }
  activeContactCheckpoint = pointerType === 'touch' ? createContactCheckpoint(activeState) : null;
  activePointerId = event.pointerId;
  activePointerType = pointerType;
  activeContactStrokeId = activeState.nextStrokeId++;
  try {
    canvas.setPointerCapture(event.pointerId);
  } catch (_) {
    // Pointer capture is optional; events still work without it.
  }
  startTimer(activeState);
  const point = eventPoint(event, activeState, true);
  point.strokeId = activeContactStrokeId;
  updateDeviceLabel(pointerType, point);
  beginCapturedContact(activeState, pointerType, point, activeContactStrokeId);
  activeContactLastPoint = point;
  recordPenMotion(activeState, point, 'pen_down');
  recordEvent(activeState, 'pen_down', {
    pointer_type: pointerType,
    pressure_source: point.pressureSource,
    stroke_id: activeContactStrokeId
  }, point.activityTimeMs);
  if (activeMode === 'dot') dotPointerDown(event, point);
  else drawingPointerDown(event, point);
  const interaction = (activeMode === 'dot' ? activeState.dot.activePath : activeState.activeStroke)
    || { id: activeContactStrokeId };
  recordTaskInteractionPoint(activeState, point, interaction, 'start');
}

function handlePointerMove(event) {
  if (event.pointerId !== activePointerId) return;
  event.preventDefault();
  let events = [event];
  if (typeof event.getCoalescedEvents === 'function') {
    try {
      events = event.getCoalescedEvents();
    } catch (_) {
      events = [event];
    }
  }
  const samples = events.length ? events : [event];
  samples.forEach(sample => {
    const point = eventPoint(sample, activeState, true);
    point.strokeId = activeContactStrokeId;
    if (point.pointerType === 'pen') lastPenInputAt = performance.now();
    activeContactLastPoint = point;
    if (activeMode === 'dot') dotPointerMove(point);
    else drawingPointerMove(point);
    const interaction = (activeMode === 'dot' ? activeState.dot.activePath : activeState.activeStroke)
      || { id: activeContactStrokeId };
    recordPenMotion(activeState, point, 'pen_down');
    recordTaskInteractionPoint(activeState, point, interaction);
  });
  updateDeviceLabel(activePointerType, activeContactLastPoint);
  scheduleRender();
}

function handlePointerEnd(event, cancelled = false) {
  if (event.pointerId !== activePointerId) return;
  event.preventDefault();
  const point = eventPoint(event, activeState, false);
  point.strokeId = activeContactStrokeId;
  activeContactLastPoint = point;
  const interaction = (activeMode === 'dot' ? activeState.dot.activePath : activeState.activeStroke)
    || { id: activeContactStrokeId };
  recordPenMotion(activeState, point, 'pen_up');
  recordEvent(activeState, 'pen_up', {
    pointer_type: activePointerType || normalizedPointerType(event.pointerType),
    cancelled,
    stroke_id: Number.isInteger(interaction?.id) ? interaction.id : null
  }, point.activityTimeMs);
  if (activeMode === 'dot') dotPointerUp(point, cancelled);
  else drawingPointerUp(point, cancelled, cancelled ? 'pointer_cancel' : null);
  recordTaskInteractionPoint(activeState, point, interaction, 'end');
  activeState.lastStrokeEnd = activeState.lastCapturedTimestamp;
  const pointerId = activePointerId;
  activePointerId = null;
  activePointerType = null;
  activeContactStrokeId = null;
  activeContactLastPoint = null;
  activeContactCheckpoint = null;
  try {
    if (canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId);
  } catch (_) {
    // Safe to ignore when capture was unavailable.
  }
}

function strokesForAnalysis(state) {
  return state.activeStroke ? [...state.strokes, state.activeStroke] : state.strokes;
}

function motionStrokesForAnalysis(state) {
  if (state.mode !== 'dot') return strokesForAnalysis(state);
  const paths = state.dot.activePath
    ? [...state.dot.segments, state.dot.activePath]
    : state.dot.segments;
  return paths.map(path => ({
    ...path,
    eraser: false,
    pauseBeforeMs: path.pauseBeforeMs || 0,
    inStrokePauses: path.inStrokePauses || []
  }));
}

function motionAnalysis(state) {
  const strokes = motionStrokesForAnalysis(state).filter(stroke => !stroke.eraser);
  const points = strokes.flatMap(stroke => stroke.points);
  const contactPoints = points.filter(point => point.isContact !== false);
  const speeds = contactPoints.map(point => point.speed).filter(Number.isFinite);
  const accelerations = contactPoints.map(point => point.acceleration).filter(Number.isFinite);
  const jerks = contactPoints.map(point => point.jerk).filter(Number.isFinite);
  const pressuresByPointerType = new Map();
  contactPoints.forEach(point => {
    if (!Number.isFinite(point.pressure)) return;
    const pointerType = normalizedPointerType(point.pointerType);
    if (!pressuresByPointerType.has(pointerType)) pressuresByPointerType.set(pointerType, []);
    pressuresByPointerType.get(pointerType).push(point.pressure);
  });
  const pressureVariations = [...pressuresByPointerType.values()].flatMap(pressures => {
    const signal = summarizePressureValues(pressures);
    if (!signal.confirmed || pressures.length <= 2) return [];
    return [{
      value: standardDeviation(pressures) / Math.max(0.01, average(pressures)) * 100,
      weight: pressures.length
    }];
  });
  const strokeSpeeds = strokes
    .map(stroke => average(stroke.points
      .filter(point => point.isContact !== false)
      .map(point => point.speed)
      .filter(Number.isFinite)))
    .filter(value => value > 0);
  const intraStrokeVariations = strokes
    .map(stroke => {
      const values = stroke.points
        .filter(point => point.isContact !== false)
        .map(point => point.speed)
        .filter(Number.isFinite);
      return values.length > 2 ? standardDeviation(values) / Math.max(1, average(values)) : null;
    })
    .filter(Number.isFinite);
  const speedVariation = speeds.length > 2 ? standardDeviation(speeds) / Math.max(1, average(speeds)) : 0;
  const accelerationVariation = accelerations.length > 2
    ? standardDeviation(accelerations) / Math.max(1, average(accelerations.map(Math.abs)))
    : 0;
  const jerkVariation = jerks.length > 2
    ? standardDeviation(jerks) / Math.max(1, average(jerks.map(Math.abs)))
    : 0;
  const smoothness = speeds.length > 3
    ? clamp(100 - speedVariation * 38 - Math.min(2.5, accelerationVariation) * 12 - Math.min(2.5, jerkVariation) * 6)
    : 0;
  const strokeVariability = intraStrokeVariations.length
    ? clamp(average(intraStrokeVariations) * 100)
    : 0;
  const pressureVariationWeight = pressureVariations.reduce((sum, item) => sum + item.weight, 0);
  const pressureVariation = pressureVariationWeight
    ? clamp(pressureVariations.reduce((sum, item) => sum + item.value * item.weight, 0) / pressureVariationWeight)
    : null;
  const pauses = strokes
    .flatMap(stroke => [stroke.pauseBeforeMs, ...(stroke.inStrokePauses || [])])
    .filter(value => value >= PAUSE_THRESHOLD_MS);

  return {
    pointCount: contactPoints.length,
    strokeCount: strokes.length,
    averageSpeedPxPerSecond: average(speeds),
    speedVariationPercent: clamp(speedVariation * 100),
    meanAbsoluteAccelerationPxPerSecond2: average(accelerations.map(Math.abs)),
    accelerationVariationPercent: clamp(accelerationVariation * 100),
    accelerationVariance: accelerations.length ? standardDeviation(accelerations) ** 2 : 0,
    jerkVariance: jerks.length ? standardDeviation(jerks) ** 2 : 0,
    movementSmoothnessPercent: smoothness,
    strokeVariabilityPercent: strokeVariability,
    betweenStrokeSpeedVariabilityPercent: strokeSpeeds.length > 1
      ? clamp(standardDeviation(strokeSpeeds) / Math.max(1, average(strokeSpeeds)) * 100)
      : 0,
    pressureVariationPercent: pressureVariation,
    pauseCount: pauses.length,
    pauseFrequencyPerMinute: currentElapsed(state) ? pauses.length / (currentElapsed(state) / 60000) : 0,
    pauseDurationsMs: pauses,
    totalPauseDurationMs: pauses.reduce((sum, value) => sum + value, 0),
    velocityProfilePxPerSecond: speeds.map(value => round(value, 2))
  };
}

function turnAngle(a, b, c) {
  const first = Math.atan2(b.v - a.v, b.u - a.u);
  const second = Math.atan2(c.v - b.v, c.u - b.u);
  let difference = Math.abs(second - first);
  while (difference > Math.PI) difference = Math.abs(difference - Math.PI * 2);
  return difference;
}

function calculateCurvatureAccuracy(state) {
  const target = state.trace.target;
  const differences = [];
  strokesForAnalysis(state).filter(stroke => !stroke.eraser).forEach(stroke => {
    for (let i = 2; i < stroke.points.length - 2; i += 2) {
      const a = stroke.points[i - 2];
      const b = stroke.points[i];
      const c = stroke.points[i + 2];
      if (!Number.isInteger(b.targetIndex)) continue;
      const targetA = target[(b.targetIndex - 3 + target.length) % target.length];
      const targetB = target[b.targetIndex];
      const targetC = target[(b.targetIndex + 3) % target.length];
      differences.push(Math.abs(turnAngle(a, b, c) - turnAngle(targetA, targetB, targetC)));
    }
  });
  return differences.length ? clamp(100 - average(differences) / Math.PI * 100) : 0;
}

function calculateDotAnalysis(state) {
  const dot = state.dot;
  const scale = Math.min(canvasSize.width, canvasSize.height) || 500;
  const deviationUnits = dot.segments.map(segment => segment.averageDeviationUnit);
  const meanDeviationTaskUnits = average(deviationUnits);
  const meanDeviationPx = average(deviationUnits) * scale;
  const toleranceTaskUnits = [0.046, 0.034, 0.025][state.level - 1] || 0.046;
  const lineAccuracy = dot.segments.length
    ? clamp(100 - meanDeviationTaskUnits / (toleranceTaskUnits * 1.5) * 100)
    : 0;
  const sequenceAccuracy = dot.attempts ? clamp(dot.correctAttempts / dot.attempts * 100) : 0;
  const connectionSpeeds = dot.segments
    .flatMap(segment => segment.points.map(point => point.speed))
    .filter(Number.isFinite);
  const averageConnectionSpeed = average(connectionSpeeds);
  const pauses = dot.segments
    .flatMap(segment => [segment.pauseBeforeMs, ...(segment.inStrokePauses || [])])
    .concat(dot.errors.flatMap(error => error.pauseDurationsMs || []))
    .filter(value => value >= PAUSE_THRESHOLD_MS);
  const progress = clamp(dot.current / dot.points.length * 100);
  const lastError = dot.errors[dot.errors.length - 1];
  const motion = motionAnalysis(state);

  return {
    ...motion,
    progress,
    progressDetail: `${dot.current} / ${dot.points.length} dots`,
    sequenceAccuracy,
    lineAccuracy,
    meanDeviationTaskUnits,
    meanDeviationPx,
    toleranceTaskUnits,
    completionTimeMs: currentElapsed(state),
    pauseCount: pauses.length,
    pauseDurationsMs: pauses,
    pauseFrequencyPerMinute: currentElapsed(state) ? pauses.length / (currentElapsed(state) / 60000) : 0,
    errorCount: dot.errors.length,
    wrongConnections: dot.errors,
    speedAccuracyTradeoff: {
      averageSpeedPxPerSecond: averageConnectionSpeed,
      lineAccuracyPercent: lineAccuracy,
      sequenceAccuracyPercent: sequenceAccuracy
    },
    lastError
  };
}

function calculateTraceAnalysis(state) {
  const target = state.trace.target;
  const visited = traceVisitedIndices(state);
  const progress = clamp(visited.size / target.length * 100);
  const analysisStrokes = strokesForAnalysis(state);
  const points = analysisStrokes.flatMap(stroke => stroke.points).filter(point => Number.isFinite(point.deviationUnit));
  const sampledDeviations = analysisStrokes.flatMap(stroke => [
    ...stroke.points.map(point => point.deviationUnit).filter(Number.isFinite),
    ...(stroke.interpolatedDeviations || [])
  ]);
  const averageDeviationUnit = average(sampledDeviations);
  const averageDeviationPx = averageDeviationUnit * (Math.min(canvasSize.width, canvasSize.height) || 500);
  const tolerance = traceTolerance(state.level);
  const boundaryAccuracy = points.length ? clamp(100 - averageDeviationUnit / (tolerance * 2.25) * 100) : 0;
  const curvatureAccuracy = calculateCurvatureAccuracy(state);
  const shapeSimilarity = points.length ? clamp(Math.sqrt(progress * boundaryAccuracy) * .82 + curvatureAccuracy * .18) : 0;
  const motion = motionAnalysis(state);
  const errorCount = state.trace.startErrors + strokesForAnalysis(state).reduce((sum, stroke) => sum + stroke.errors, 0);

  return {
    progress,
    progressDetail: `${Math.round(progress)}% of boundary`,
    boundaryAccuracy,
    averageBoundaryDeviationTaskUnits: averageDeviationUnit,
    averageBoundaryDeviationPx: averageDeviationPx,
    curvatureTrackingAccuracyPercent: curvatureAccuracy,
    shapeSimilarityPercent: shapeSimilarity,
    completionTimeMs: currentElapsed(state),
    strokeCount: motion.strokeCount,
    errorCount,
    speedAccuracyTradeoff: {
      averageSpeedPxPerSecond: motion.averageSpeedPxPerSecond,
      boundaryAccuracyPercent: boundaryAccuracy
    },
    ...motion
  };
}

function calculateFillAnalysis(state) {
  const cells = state.fill.cells;
  const painted = cells.filter(cell => cell.painted);
  const fillDensity = cells.length ? painted.length / cells.length * 100 : 0;
  const zones = Array.from({ length: 9 }, () => ({ total: 0, painted: 0 }));
  cells.forEach(cell => {
    zones[cell.zone].total += 1;
    if (cell.painted) zones[cell.zone].painted += 1;
  });
  const zoneCoverage = zones.filter(zone => zone.total).map(zone => zone.painted / zone.total);
  const meanCoverage = average(zoneCoverage);
  const consistency = meanCoverage
    ? clamp((1 - standardDeviation(zoneCoverage) / Math.max(.08, meanCoverage)) * 100)
    : 0;
  const drawingStrokes = strokesForAnalysis(state).filter(stroke => !stroke.eraser);
  const totalSamples = drawingStrokes.reduce((sum, stroke) => sum + stroke.totalSamples, 0);
  const insideSamples = drawingStrokes.reduce((sum, stroke) => sum + stroke.insideSamples, 0);
  const boundaryViolations = drawingStrokes.reduce((sum, stroke) => sum + stroke.violations, 0);
  const insideRate = totalSamples ? insideSamples / totalSamples * 100 : 0;
  const fillAccuracy = totalSamples
    ? clamp(insideRate * .6 + fillDensity * .27 + consistency * .13 - Math.max(0, boundaryViolations - 2) * 1.5)
    : 0;
  const sequence = drawingStrokes.map(stroke => {
    const item = PALETTE.find(color => color.value.toLowerCase() === stroke.color.toLowerCase());
    return item?.name || stroke.color;
  });
  const compactSequence = sequence.filter((name, index) => index === 0 || name !== sequence[index - 1]);
  const motion = motionAnalysis(state);

  return {
    progress: clamp(fillDensity),
    progressDetail: `${Math.round(fillDensity)}% filled`,
    fillDensity,
    unfilledAreaPercent: clamp(100 - fillDensity),
    coverageConsistencyPercent: consistency,
    coloringAccuracyPercent: fillAccuracy,
    boundaryViolationCount: boundaryViolations,
    coloringSequencePattern: compactSequence,
    completionTimeMs: currentElapsed(state),
    speedAccuracyTradeoff: {
      averageSpeedPxPerSecond: motion.averageSpeedPxPerSecond,
      coloringAccuracyPercent: fillAccuracy
    },
    ...motion
  };
}

function calculateSpatialCoverage(state) {
  const columns = 16;
  const rows = 10;
  const cells = Array.from({ length: columns * rows }, (_, index) => ({
    nx: (index % columns + .5) / columns,
    ny: (Math.floor(index / columns) + .5) / rows,
    painted: false
  }));
  strokesForAnalysis(state).forEach(stroke => {
    if (!stroke.points.length) return;
    const radius = Math.max(.012, stroke.size / Math.max(1, Math.min(canvasSize.width, canvasSize.height)) / 2);
    cells.forEach(cell => {
      let touched = false;
      if (stroke.points.length === 1) {
        touched = Math.hypot(cell.nx - stroke.points[0].nx, cell.ny - stroke.points[0].ny) <= radius;
      } else {
        for (let i = 1; i < stroke.points.length && !touched; i++) {
          touched = pointSegmentDistance(
            { x: cell.nx, y: cell.ny },
            { x: stroke.points[i - 1].nx, y: stroke.points[i - 1].ny },
            { x: stroke.points[i].nx, y: stroke.points[i].ny }
          ) <= radius;
        }
      }
      if (touched) cell.painted = !stroke.eraser;
    });
  });
  return cells.filter(cell => cell.painted).length / cells.length * 100;
}

function calculateFreeAnalysis(state) {
  const motion = motionAnalysis(state);
  const spatialCoverage = calculateSpatialCoverage(state);
  const pointEngagement = clamp(motion.pointCount / 450 * 100);
  const timeEngagement = clamp(currentElapsed(state) / 90000 * 100);
  const openProgress = state.completed ? 100 : clamp(pointEngagement * .55 + timeEngagement * .25 + spatialCoverage * .2, 0, 95);
  return {
    progress: openProgress,
    progressDetail: state.completed ? 'Drawing complete' : 'Open-ended session',
    drawingTimeMs: currentElapsed(state),
    spatialCoveragePercent: spatialCoverage,
    ...motion
  };
}

function metric(icon, label, value, detail = '') {
  return { icon, label, value, detail };
}

function analysisForMode(state) {
  if (state.mode === 'dot') {
    const result = calculateDotAnalysis(state);
    const lastError = result.lastError;
    const errorDetail = !lastError
      ? 'No wrong connections'
      : lastError.actual
        ? `Expected ${lastError.expected}, selected ${lastError.actual}`
        : `Expected ${lastError.expected}, missed target`;
    return {
      ...result,
      metrics: [
        metric('◷', 'Completion time', formatTime(result.completionTimeMs), state.completed ? 'Completed' : 'Running from first attempt'),
        metric('✓', 'Sequence accuracy', state.dot.attempts ? `${Math.round(result.sequenceAccuracy)}%` : '—', `${result.errorCount} ordering error${result.errorCount === 1 ? '' : 's'}`),
        metric('⌁', 'Line accuracy', state.dot.segments.length ? `${Math.round(result.lineAccuracy)}%` : '—', state.dot.segments.length ? `${result.meanDeviationPx.toFixed(1)} px average deviation` : 'Waiting for a connection'),
        metric('Ⅱ', 'Pause frequency', String(result.pauseCount), `${formatDuration(result.pauseDurationsMs.reduce((sum, value) => sum + value, 0))} total pause time`),
        metric('!', 'Error pattern', String(result.errorCount), errorDetail)
      ],
      ready: activeState.dot.current >= activeState.dot.points.length
    };
  }

  if (state.mode === 'trace') {
    const result = calculateTraceAnalysis(state);
    return {
      ...result,
      metrics: [
        metric('◷', 'Completion time', formatTime(result.completionTimeMs), `${result.strokeCount} stroke${result.strokeCount === 1 ? '' : 's'}`),
        metric('◎', 'Boundary accuracy', result.pointCount ? `${Math.round(result.boundaryAccuracy)}%` : '—', `${result.errorCount} off-path episode${result.errorCount === 1 ? '' : 's'}`),
        metric('↝', 'Average deviation', result.pointCount ? `${result.averageBoundaryDeviationPx.toFixed(1)} px` : '—', 'Distance from target boundary'),
        metric('◇', 'Shape similarity', result.pointCount ? `${Math.round(result.shapeSimilarityPercent)}%` : '—', `${Math.round(result.curvatureTrackingAccuracyPercent)}% curvature tracking`),
        metric('∿', 'Movement smoothness', result.pointCount > 3 ? `${Math.round(result.movementSmoothnessPercent)}%` : '—', `${Math.round(result.averageSpeedPxPerSecond)} px/s average speed`),
        metric('Ⅱ', 'Pauses', String(result.pauseCount), `${formatDuration(result.totalPauseDurationMs)} total`)
      ],
      ready: result.progress >= 85 && result.shapeSimilarityPercent >= 60 && result.pointCount > 5
    };
  }

  if (state.mode === 'fill') {
    const result = calculateFillAnalysis(state);
    const sequence = result.coloringSequencePattern.length ? result.coloringSequencePattern.join(' → ') : 'No color sequence yet';
    return {
      ...result,
      metrics: [
        metric('◷', 'Completion time', formatTime(result.completionTimeMs), `${result.strokeCount} coloring stroke${result.strokeCount === 1 ? '' : 's'}`),
        metric('◎', 'Fill accuracy', result.pointCount ? `${Math.round(result.coloringAccuracyPercent)}%` : '—', 'Boundary control + coverage'),
        metric('!', 'Boundary violations', String(result.boundaryViolationCount), result.boundaryViolationCount ? 'Brush crossed the outline' : 'Inside the outline'),
        metric('□', 'Unfilled area', `${Math.round(result.unfilledAreaPercent)}%`, `${Math.round(result.fillDensity)}% coverage`),
        metric('∿', 'Coverage consistency', result.pointCount ? `${Math.round(result.coverageConsistencyPercent)}%` : '—', 'Uniformity across the region'),
        metric('●', 'Color sequence', String(result.coloringSequencePattern.length), sequence)
      ],
      ready: result.fillDensity >= 75 && result.pointCount > 3
    };
  }

  const result = calculateFreeAnalysis(state);
  return {
    ...result,
    metrics: [
      metric('◷', 'Drawing time', formatTime(result.drawingTimeMs), `${result.pointCount} captured coordinates`),
      metric('⌁', 'Stroke count', String(result.strokeCount), `${Math.round(result.averageSpeedPxPerSecond)} px/s average speed`),
      metric('≋', 'Stroke variability', result.pointCount > 3 ? `${Math.round(result.strokeVariabilityPercent)}%` : '—', `${Math.round(result.speedVariationPercent)}% speed variation`),
      metric('▥', 'Pressure variation', result.pressureVariationPercent == null ? 'N/A' : `${Math.round(result.pressureVariationPercent)}%`, result.pressureVariationPercent == null ? 'Dynamic stylus pressure required' : 'Confirmed contact-only pressure'),
      metric('∿', 'Movement smoothness', result.pointCount > 3 ? `${Math.round(result.movementSmoothnessPercent)}%` : '—', 'Speed, acceleration, and jerk'),
      metric('Ⅱ', 'Pauses', String(result.pauseCount), `${formatDuration(result.totalPauseDurationMs)} total`),
      metric('□', 'Spatial coverage', `${Math.round(result.spatialCoveragePercent)}%`, 'Canvas regions explored')
    ],
    ready: result.strokeCount > 0
  };
}

function measurementItemMarkup(item) {
  return `
    <div class="measurement-item${item.available ? ' available' : ''}">
      <i aria-hidden="true"></i>
      <span>${escapeHtml(item.label)}</span>
      <small>${escapeHtml(item.value)}</small>
    </div>
  `;
}

function renderClinicalLayers(state, analysis) {
  const config = MODE_CONFIG[state.mode];
  const pipeline = PIPELINE_CONFIG[state.mode];
  const penMotion = state.rawData.penMotion;
  const taskInteraction = state.rawData.taskInteraction;
  const events = state.rawData.events;
  const velocityCount = penMotion.filter(item => Number.isFinite(item.instantaneous_pen_velocity_px_per_second)).length;
  const accelerationCount = penMotion.filter(item => Number.isFinite(item.instantaneous_pen_acceleration_px_per_second2)).length;
  const boundaryCount = taskInteraction.filter(item => Number.isFinite(item.boundary_distance)).length;
  const pauseCount = taskInteraction.filter(item => Number.isFinite(item.pause_start) && Number.isFinite(item.pause_end)).length;
  const strokeCount = taskInteraction.filter(item => Number.isFinite(item.stroke_start)).length;
  const sensors = sensorSummaryFromStats(state.sensorStats);
  const pressureAvailable = sensors.pressure.confirmed;
  const pressureReported = sensors.pressure.reported;
  const tiltAvailable = sensors.tiltConfirmed;
  const lastMotion = penMotion[penMotion.length - 1];
  const lastVelocity = [...penMotion].reverse().find(item => Number.isFinite(item.instantaneous_pen_velocity_px_per_second));
  const lastAcceleration = [...penMotion].reverse().find(item => Number.isFinite(item.instantaneous_pen_acceleration_px_per_second2));
  const lastBoundary = [...taskInteraction].reverse().find(item => Number.isFinite(item.boundary_distance));
  const lastPressure = sensors.lastPressure;
  const lastTilt = sensors.lastTilt;
  const compactNumber = value => Math.abs(value) >= 10000 ? value.toExponential(1) : round(value, 1).toLocaleString();
  const hasSamples = penMotion.length > 0;
  const isActivelyCapturing = state === activeState && activePointerId !== null;
  const inputDevices = [...state.deviceTypes];
  const inputLabel = inputDevices.length
    ? inputDevices.map(type => ({
      pen: 'Apple Pencil / stylus',
      touch: 'Touchscreen',
      mouse: 'Mouse / trackpad'
    }[type] || 'Pointer')).join(' + ')
    : 'Awaiting device';

  $('medicalActivityName').textContent = config.title;
  $('pipelineObjective').textContent = `${config.clinical.objectives[0]}${config.clinical.objectives.length > 1 ? ` +${config.clinical.objectives.length - 1}` : ''}`;
  $('pipelineConstruct').textContent = `${config.clinical.constructs[0]}${config.clinical.constructs.length > 1 ? ` +${config.clinical.constructs.length - 1}` : ''}`;
  $('pipelineObjective').title = config.clinical.objectives.join(', ');
  $('pipelineConstruct').title = config.clinical.constructs.join(', ');
  $('pipelineMetric').textContent = pipeline.metric;
  $('pipelineMeasurement').textContent = pipeline.measurement;
  $('pipelineRaw').textContent = pipeline.raw;

  $('rawSampleCount').textContent = String(penMotion.length);
  $('taskRecordCount').textContent = String(taskInteraction.length);
  $('eventRecordCount').textContent = String(events.length);
  $('captureElapsed').textContent = formatTime(currentElapsed(state));

  const captureLabel = state.completed ? 'CAPTURED' : isActivelyCapturing ? 'CAPTURING' : 'READY';
  $('captureStatus').lastChild.textContent = ` ${captureLabel}`;
  $('captureStatus').classList.toggle('recording', isActivelyCapturing);
  $('measurementStatus').lastChild.textContent = state.completed
    ? ' Capture complete'
    : isActivelyCapturing ? ' Capture active' : hasSamples ? ' Session active' : ' Ready to capture';
  $('measurementStatus').classList.toggle('active', isActivelyCapturing);

  const directMeasurements = [
    { label: 'Timestamp', available: hasSamples, value: hasSamples ? `${Math.round(lastMotion.timestamp)} ms` : 'Waiting' },
    { label: 'Pointer position (x, y)', available: hasSamples, value: hasSamples ? `${Math.round(lastMotion.x)}, ${Math.round(lastMotion.y)} px` : 'Waiting' },
    {
      label: 'Pressure',
      available: pressureAvailable,
      value: pressureAvailable
        ? lastPressure.pressure.toFixed(2)
        : pressureReported ? `${lastPressure.pressure.toFixed(2)} · unconfirmed` : 'Not exposed'
    },
    { label: 'Contact state', available: hasSamples, value: hasSamples ? lastMotion.pen_state.replace('_', ' ') : 'Waiting' },
    {
      label: 'Stylus tilt',
      available: tiltAvailable,
      value: tiltAvailable
        ? `${lastTilt.tilt.toFixed(1)}°`
        : sensors.tiltReported ? `${lastTilt.tilt.toFixed(1)}° · unconfirmed` : 'Not exposed'
    }
  ];
  const fillCells = state.mode === 'fill' ? state.fill.cells : [];
  const paintedCells = fillCells.filter(cell => cell.painted).length;
  const computedMeasurements = [
    { label: 'Instantaneous velocity', available: velocityCount > 0, value: velocityCount ? `${compactNumber(lastVelocity.instantaneous_pen_velocity_px_per_second)} px/s` : 'Waiting' },
    { label: 'Instantaneous acceleration', available: accelerationCount > 0, value: accelerationCount ? `${compactNumber(lastAcceleration.instantaneous_pen_acceleration_px_per_second2)} px/s²` : 'Waiting' },
    { label: 'Distance to boundary', available: boundaryCount > 0, value: state.mode === 'free' ? 'Not used' : boundaryCount ? `${lastBoundary.boundary_distance.toFixed(4)} task u` : 'Waiting' },
    { label: 'Pause duration', available: pauseCount > 0, value: pauseCount ? `${pauseCount} intervals` : 'None yet' },
    { label: 'Stroke segmentation', available: strokeCount > 0, value: strokeCount ? `${strokeCount} contacts` : 'Waiting' },
    { label: 'Direction vectors', available: velocityCount > 0, value: velocityCount ? `${velocityCount} vectors` : 'Waiting' },
    {
      label: 'Fill density map',
      available: state.mode === 'fill' && paintedCells > 0,
      value: state.mode !== 'fill' ? 'Mode specific' : paintedCells ? `${paintedCells}/${fillCells.length} cells` : 'Waiting'
    }
  ];
  $('directMeasurements').innerHTML = directMeasurements.map(measurementItemMarkup).join('');
  $('computedMeasurements').innerHTML = computedMeasurements.map(measurementItemMarkup).join('');

  if (!hasSamples) {
    $('captureQualityText').textContent = 'Begin an activity to inspect sensor availability and sample capture.';
  } else if (inputDevices.every(type => type === 'mouse')) {
    $('captureQualityText').textContent = `${penMotion.length} motion samples captured via mouse / trackpad; position and contact are available, but browsers do not expose standard trackpad pressure or tilt.`;
  } else {
    const pressureText = pressureAvailable
      ? 'dynamic pressure detected'
      : pressureReported ? 'pressure reported but not yet distinguishable from the browser fallback' : 'pressure unavailable';
    const tiltText = tiltAvailable
      ? 'stylus angle detected'
      : sensors.tiltReported ? 'stylus angle reported but not yet varied' : 'tilt unavailable';
    $('captureQualityText').textContent = `${penMotion.length} motion samples captured via ${inputLabel.toLowerCase()}; ${pressureText}; ${tiltText}.`;
  }
  $('sensorAvailability').textContent = inputLabel;

  const interpretationReady = state.completed;
  $('interpretationStatus').lastChild.textContent = interpretationReady ? ' Ready for review' : ' Collecting';
  $('interpretationObservation').textContent = interpretationReady
    ? taskObservation(state, analysis)
    : hasSamples
      ? `${penMotion.length} raw samples are being organized into task-level evidence. Complete the activity to prepare an observation.`
      : 'Complete the activity to prepare a task-level observation for review.';

  $('interpretationCards').innerHTML = config.clinical.constructs.map((construct, index) => {
    const evidence = config.clinical.evidence.filter((_, evidenceIndex) => evidenceIndex % config.clinical.constructs.length === index);
    const fallbackEvidence = evidence.length ? evidence : [config.clinical.evidence[index % config.clinical.evidence.length]];
    return `
      <article class="construct-card">
        <h4>${escapeHtml(construct)}</h4>
        <span>${interpretationReady ? 'READY' : 'COLLECTING'}</span>
        <div class="evidence-tags">${fallbackEvidence.map(item => `<small class="evidence-tag">${escapeHtml(item)}</small>`).join('')}</div>
        <p>Supported by task evidence only; no normative comparison is applied.</p>
      </article>
    `;
  }).join('');
}

function renderAnalysis() {
  const analysis = analysisForMode(activeState);
  const progress = Math.round(analysis.progress);
  $('progressValue').textContent = `${progress}%`;
  $('progressDetail').textContent = analysis.progressDetail;
  $('progressBar').style.width = `${progress}%`;
  $('progressBar').parentElement.setAttribute('aria-valuenow', String(progress));
  $('metricList').innerHTML = analysis.metrics.map(item => `
    <div class="metric-row">
      <span class="metric-icon" aria-hidden="true">${item.icon}</span>
      <div class="metric-copy"><span>${item.label} <i>Derived</i></span><small title="${escapeHtml(item.detail)}">${escapeHtml(item.detail)}</small></div>
      <strong>${escapeHtml(item.value)}</strong>
    </div>
  `).join('');

  $('completeButton').disabled = activeState.completed || !analysis.ready;
  $('completeButton').textContent = activeState.completed ? 'Activity complete' : activeMode === 'free' ? 'Finish drawing' : 'Complete activity';
  const canExport = Object.values(activityStates).some(hasActivityData);
  $('exportButton').disabled = !canExport;
  $('exportButton').title = canExport
    ? 'Export the local clinical data session as JSON'
    : 'Begin an activity to enable export';
  $('undoButton').disabled = !activeState.strokes.length;
  $('redoButton').disabled = !activeState.redoStack.length;
  renderClinicalLayers(activeState, analysis);

  if (activeMode === 'dot') {
    const visited = activeState.dot.current;
    const total = activeState.dot.points.length;
    if (activeState.completed) {
      $('instructionText').textContent = 'All numbered dots are connected.';
      $('instructionHint').textContent = 'Review your path metrics or export the session.';
    } else {
      const from = Math.max(1, visited);
      const to = Math.min(total, from + 1);
      $('instructionText').textContent = `${visited ? 'Continue' : 'Start'} from dot ${from} to dot ${to}.`;
      $('instructionHint').textContent = 'Release over the next dot to complete the connection.';
    }
  }
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function hasActivityData(state) {
  if (!state) return false;
  return Boolean(state.startedAt || state.strokes.length || state.dot?.segments.length || state.dot?.errors.length);
}

function scheduleRender(force = false) {
  renderForceQueued ||= force;
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => {
    renderQueued = false;
    const shouldForce = renderForceQueued;
    renderForceQueued = false;
    renderNow(shouldForce);
  });
}

function renderNow(force = true) {
  if (canvasSize.width > 0 && canvasSize.height > 0) redrawCanvas();
  const now = performance.now();
  if (!$('medicalView').hidden && previewSize.width > 0 && previewSize.height > 0 && (force || now - lastPreviewRender >= 90)) {
    drawPreview();
    lastPreviewRender = now;
  }
  if (force || now - lastAnalysisRender >= 120) {
    renderAnalysis();
    lastAnalysisRender = now;
  }
}

function showToast(message, type = '') {
  clearTimeout(toastTimer);
  const toast = $('canvasToast');
  toast.textContent = message;
  toast.className = `canvas-toast show ${type}`.trim();
  toastTimer = setTimeout(() => {
    toast.className = 'canvas-toast';
  }, 2100);
}

function updateDeviceLabel(pointerType, point = null) {
  const recordedPressure = activeState
    ? sensorSummaryFromStats(activeState.sensorStats, pointerType).pressure.confirmed
    : false;
  const currentPressure = Number.isFinite(point?.pressure)
    && Math.abs(point.pressure - PRESSURE_DEFAULT) > PRESSURE_EPSILON;
  const pressureConfirmed = recordedPressure || currentPressure;
  const labels = {
    pen: pressureConfirmed ? 'Apple Pencil / stylus · pressure active' : 'Apple Pencil / stylus',
    touch: pressureConfirmed ? 'Touch input · pressure active' : 'Touch input',
    mouse: 'Mouse / trackpad · press and drag'
  };
  $('deviceType').textContent = labels[pointerType] || 'Pointer input';
}

function renderSwatches() {
  $('swatches').innerHTML = PALETTE.map(color => `
    <button class="swatch${activeState.color.toLowerCase() === color.value.toLowerCase() ? ' active' : ''}"
      type="button" data-color="${color.value}" style="background:${color.value}"
      aria-label="${color.name}" aria-pressed="${activeState.color.toLowerCase() === color.value.toLowerCase()}"></button>
  `).join('');
}

function renderBrushes() {
  $('brushSizes').innerHTML = BRUSHES.map(size => `
    <button class="brush-button${activeState.brushSize === size ? ' active' : ''}"
      type="button" data-size="${size}" aria-label="${size === 5 ? 'Small' : size === 10 ? 'Medium' : 'Large'} brush"
      aria-pressed="${activeState.brushSize === size}">
      <i style="width:${Math.max(4, size * .62)}px;height:${Math.max(4, size * .62)}px"></i>
    </button>
  `).join('');
}

function applyModeToUi() {
  const config = MODE_CONFIG[activeMode];
  const [accent, soft, rgb] = config.theme;
  document.documentElement.style.setProperty('--mode-accent', accent);
  document.documentElement.style.setProperty('--mode-soft', soft);
  document.documentElement.style.setProperty('--mode-rgb', rgb);
  document.body.dataset.mode = activeMode;

  document.querySelectorAll('.mode-tab').forEach(tab => {
    const selected = tab.dataset.mode === activeMode;
    tab.classList.toggle('active', selected);
    tab.setAttribute('aria-pressed', String(selected));
  });
  $('stepBadge').textContent = config.step;
  $('activityKicker').textContent = config.kicker;
  $('activityTitle').textContent = config.title;
  $('activityDescription').textContent = config.description;
  $('instructionText').textContent = config.instruction;
  $('instructionHint').textContent = config.hint;
  $('tipText').textContent = config.tip;
  $('measuresTitle').textContent = config.measuresTitle;
  $('measureChips').innerHTML = config.measures.map(item => `<span class="measure-chip">${escapeHtml(item)}</span>`).join('');

  $('levelSelect').value = String(activeState.level);
  $('shapeSelect').value = activeState.shape;
  $('shapeControl').hidden = activeMode === 'dot' || activeMode === 'free';
  $('levelSelect').closest('.select-control').hidden = activeMode === 'free';
  $('toolDock').hidden = activeMode === 'dot' || activeMode === 'trace';
  $('canvasEmpty').hidden = activeMode !== 'free';
  $('canvasEmpty').classList.toggle('fade', activeState.strokes.length > 0);
  $('previewLabel').textContent = activeMode === 'free' ? 'Current drawing' : activeMode === 'fill' ? 'Target region' : 'Target path';
  canvas.setAttribute('aria-label', `${config.title} interactive canvas`);
  $('resetButton').querySelector('span').textContent = activeMode === 'free' ? 'New drawing' : 'Reset activity';
  $('eraserButton').classList.toggle('active', activeState.eraser);
  $('eraserButton').setAttribute('aria-pressed', String(activeState.eraser));
  renderSwatches();
  renderBrushes();
  rebuildInkLayer();
  renderNow();
}

function setProductView(view, options = {}) {
  const nextView = view === 'medical' ? 'medical' : 'activity';
  const isViewChange = nextView !== activeProductView;
  const shouldFocus = options.focus ?? isViewChange;
  const shouldScroll = options.scroll ?? isViewChange;

  if (nextView === 'medical' && isViewChange) {
    abandonActiveInput();
    pauseTimer(activeState);
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }

  activeProductView = nextView;
  const isMedical = nextView === 'medical';
  const activityView = $('activityView');
  const medicalView = $('medicalView');
  activityView.hidden = isMedical;
  medicalView.hidden = !isMedical;
  $('exportButton').hidden = !isMedical;
  $('viewToggle').setAttribute('aria-pressed', String(isMedical));
  $('viewToggle').setAttribute('aria-controls', isMedical ? 'activityView' : 'medicalView');
  $('viewToggleLabel').textContent = isMedical ? 'Back to activity' : 'Medical view';
  document.body.dataset.view = nextView;
  document.title = isMedical
    ? `Medical view — ${APP_NAME}`
    : `${APP_NAME} — Activity workspace`;

  renderAnalysis();
  requestAnimationFrame(() => {
    setupCanvases();
    const target = isMedical ? medicalView : activityView;
    if (shouldFocus && typeof target.focus === 'function') target.focus({ preventScroll: true });
    if (shouldScroll && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });
}

function abandonActiveInput(reason = 'interrupted') {
  if (!activeState) return;
  const activeInteraction = activeState.mode === 'dot' ? activeState.dot?.activePath : activeState.activeStroke;
  const lastPoint = activeInteraction?.points?.[activeInteraction.points.length - 1] || activeContactLastPoint;
  const pointerId = activePointerId;
  if (activePointerId !== null && lastPoint) {
    const syntheticPoint = {
      ...lastPoint,
      t: performance.now(),
      activityTimeMs: currentElapsed(activeState),
      isContact: false,
      synthetic: true,
      buttons: 0,
      reportedPressure: null,
      pressure: null,
      pressureSource: null,
      tilt: null,
      tiltX: null,
      tiltY: null,
      altitudeAngle: null,
      azimuthAngle: null,
      twist: null,
      tangentialPressure: null,
      contactWidth: null,
      contactHeight: null
    };
    recordPenMotion(activeState, syntheticPoint, 'pen_up');
    recordEvent(activeState, 'pen_up', {
      pointer_type: activePointerType || activeInteraction?.pointerType || 'unknown',
      cancelled: true,
      synthetic: true,
      reason,
      stroke_id: activeInteraction?.id || activeContactStrokeId
    }, syntheticPoint.activityTimeMs);
    if (activeState.mode === 'dot') dotPointerUp(syntheticPoint, true);
    else drawingPointerUp(syntheticPoint, true, reason);
    recordTaskInteractionPoint(activeState, syntheticPoint, activeInteraction || { id: activeContactStrokeId }, 'end');
    activeState.lastStrokeEnd = activeState.lastCapturedTimestamp;
  }
  if (activeState.dot?.activePath) {
    activeState.dot.activePath = null;
    if (!activeState.dot.segments.length) activeState.dot.current = 0;
  }
  activeState.activeStroke = null;
  activePointerId = null;
  activePointerType = null;
  activeContactStrokeId = null;
  activeContactLastPoint = null;
  activeContactCheckpoint = null;
  try {
    if (pointerId !== null && canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId);
  } catch (_) {
    // The pointer may already have lost capture.
  }
  rebuildInkLayer();
  if (activeState.mode === 'free') $('canvasEmpty').classList.toggle('fade', activeState.strokes.length > 0);
}

function switchMode(mode) {
  if (!MODE_CONFIG[mode] || mode === activeMode) return;
  abandonActiveInput();
  pauseTimer(activeState);
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  activeMode = mode;
  activeState = activityStates[mode] || (activityStates[mode] = createState(mode));
  activePointerId = null;
  applyModeToUi();
}

function resetActiveState() {
  abandonActiveInput();
  pauseTimer(activeState);
  const options = { level: activeState.level, shape: activeState.shape };
  activityStates[activeMode] = createState(activeMode, options);
  activeState = activityStates[activeMode];
  activePointerId = null;
  inkContext.clearRect(0, 0, canvasSize.width, canvasSize.height);
  applyModeToUi();
  showToast(activeMode === 'free' ? 'A fresh drawing is ready.' : 'Activity reset.', 'success');
}

function replaceForConfiguration() {
  abandonActiveInput();
  pauseTimer(activeState);
  const options = {
    level: Number($('levelSelect').value),
    shape: $('shapeSelect').value
  };
  activityStates[activeMode] = createState(activeMode, options);
  activeState = activityStates[activeMode];
  activePointerId = null;
  applyModeToUi();
  showToast('New task loaded.', 'success');
}

function undoStroke() {
  if (!activeState.strokes.length || activeState.completed) return;
  activeState.redoStack.push(activeState.strokes.pop());
  if (activeMode === 'fill') rebuildFillCoverage(activeState);
  rebuildInkLayer();
  scheduleRender(true);
}

function redoStroke() {
  if (!activeState.redoStack.length || activeState.completed) return;
  activeState.strokes.push(activeState.redoStack.pop());
  if (activeMode === 'fill') rebuildFillCoverage(activeState);
  rebuildInkLayer();
  scheduleRender(true);
}

function serializePoint(point, previous = null) {
  const serialized = {
    normalizedX: round(point.nx, 5),
    normalizedY: round(point.ny, 5),
    taskX: round(point.u, 5),
    taskY: round(point.v, 5),
    timeMs: round(point.activityTimeMs, 2),
    pointerType: point.pointerType,
    inContact: point.isContact !== false,
    synthetic: Boolean(point.synthetic),
    reportedPressure: point.reportedPressure == null ? null : round(point.reportedPressure, 4),
    pressure: point.pressure == null ? null : round(point.pressure, 4),
    pressureSource: point.pressureSource,
    tiltDegrees: point.tilt == null ? null : round(point.tilt, 2),
    tiltXDegrees: point.tiltX == null ? null : round(point.tiltX, 2),
    tiltYDegrees: point.tiltY == null ? null : round(point.tiltY, 2),
    altitudeAngleRadians: point.altitudeAngle == null ? null : round(point.altitudeAngle, 5),
    azimuthAngleRadians: point.azimuthAngle == null ? null : round(point.azimuthAngle, 5),
    twistDegrees: point.twist == null ? null : round(point.twist, 2),
    tangentialPressure: point.tangentialPressure == null ? null : round(point.tangentialPressure, 4),
    contactWidthPx: point.contactWidth == null ? null : round(point.contactWidth, 3),
    contactHeightPx: point.contactHeight == null ? null : round(point.contactHeight, 3),
    speedPxPerSecond: Number.isFinite(point.speed) ? round(point.speed, 2) : null,
    accelerationPxPerSecond2: Number.isFinite(point.acceleration) ? round(point.acceleration, 2) : null,
    jerkPxPerSecond3: Number.isFinite(point.jerk) ? round(point.jerk, 2) : null
  };
  if (previous && previous.isContact !== false && point.isContact !== false) {
    const deltaX = point.u - previous.u;
    const deltaY = point.v - previous.v;
    const magnitude = Math.hypot(deltaX, deltaY);
    serialized.strokeDirectionVector = {
      xTaskUnits: round(deltaX, 6),
      yTaskUnits: round(deltaY, 6),
      unitX: magnitude ? round(deltaX / magnitude, 6) : 0,
      unitY: magnitude ? round(deltaY / magnitude, 6) : 0
    };
  }
  if (Number.isInteger(point.targetIndex)) serialized.nearestBoundaryIndex = point.targetIndex;
  if (Number.isFinite(point.deviationUnit)) serialized.boundaryDeviationTaskUnits = round(point.deviationUnit, 6);
  return serialized;
}

function serializeStroke(stroke, index) {
  return {
    strokeId: stroke.id,
    index: index + 1,
    color: stroke.color,
    brushSizePx: stroke.size,
    brushSizeTaskUnits: round(stroke.sizeUnit, 6),
    coordinateSpace: stroke.coordinateSpace,
    eraser: stroke.eraser,
    pointerType: stroke.pointerType,
    cancelled: Boolean(stroke.cancelled),
    cancelReason: stroke.cancelReason || null,
    pauseBeforeMs: round(stroke.pauseBeforeMs),
    inStrokePauseDurationsMs: (stroke.inStrokePauses || []).map(value => round(value)),
    interpolatedBoundaryDeviationsTaskUnits: (stroke.interpolatedDeviations || []).map(value => round(value, 6)),
    errorEpisodes: stroke.errors,
    boundaryViolations: stroke.violations,
    points: stroke.points.map((point, pointIndex) => serializePoint(point, stroke.points[pointIndex - 1] || null))
  };
}

function fillDensityMapForState(state) {
  if (state.mode !== 'fill') return null;
  return state.fill.cells.map(cell => cell.painted ? 1 : 0);
}

function buildRawDataPacket(state) {
  const taskInteraction = state.rawData.taskInteraction.map(item => ({ ...item }));
  const fillPixelMap = fillDensityMapForState(state);
  if (fillPixelMap) {
    taskInteraction.push({
      timestamp: round(currentElapsed(state), 2),
      boundary_distance: null,
      pause_start: null,
      pause_end: null,
      stroke_id: null,
      stroke_start: null,
      stroke_end: null,
      fill_pixel_map: fillPixelMap
    });
  }

  return {
    pen_motion: state.rawData.penMotion
      .map(item => ({ ...item }))
      .sort((a, b) => a.timestamp - b.timestamp),
    task_interaction: taskInteraction.sort((a, b) => a.timestamp - b.timestamp),
    events: state.rawData.events
      .map(item => ({ ...item, metadata: item.metadata == null ? null : { ...item.metadata } }))
      .sort((a, b) => a.timestamp - b.timestamp)
  };
}

function capturedContactGroups(penMotion) {
  const groups = new Map();
  penMotion.forEach(sample => {
    if (!Number.isInteger(sample.stroke_id)) return;
    if (!groups.has(sample.stroke_id)) groups.set(sample.stroke_id, []);
    groups.get(sample.stroke_id).push(sample);
  });
  return [...groups.entries()].map(([strokeId, samples]) => ({ strokeId, samples }));
}

function directionVectorsForRawData(penMotion) {
  return capturedContactGroups(penMotion).flatMap(contact => contact.samples.slice(1).flatMap((point, index) => {
    const previous = contact.samples[index];
    if (previous.pen_state !== 'pen_down' || point.pen_state !== 'pen_down') return [];
    const x = point.task_x - previous.task_x;
    const y = point.task_y - previous.task_y;
    const magnitude = Math.hypot(x, y);
    return [{
      stroke_id: contact.strokeId,
      timestamp: point.timestamp,
      x_task_units: round(x, 6),
      y_task_units: round(y, 6),
      unit_x: magnitude ? round(x / magnitude, 6) : 0,
      unit_y: magnitude ? round(y / magnitude, 6) : 0
    }];
  }));
}

function strokeSegmentsForRawData(penMotion) {
  return capturedContactGroups(penMotion).map(contact => ({
    stroke_id: contact.strokeId,
    start_timestamp: contact.samples.length ? contact.samples[0].timestamp : null,
    end_timestamp: contact.samples.length ? contact.samples[contact.samples.length - 1].timestamp : null,
    point_count: contact.samples.length,
    ended_with_pen_up: contact.samples[contact.samples.length - 1]?.pen_state === 'pen_up'
  }));
}

function buildMeasurements(state, rawDataPacket) {
  const sensors = inputSensorSummary(rawDataPacket.pen_motion);
  const sensorTypes = [...new Set(rawDataPacket.pen_motion.map(item => item.pointer_type))];
  const sensorAvailabilityByPointerType = Object.fromEntries(sensorTypes.map(pointerType => {
    const typeSensors = inputSensorSummary(rawDataPacket.pen_motion, pointerType);
    return [pointerType, {
      pressure_reported: typeSensors.pressure.reported,
      pressure_available: typeSensors.pressure.confirmed,
      pressure_range: typeSensors.pressure.range == null ? null : round(typeSensors.pressure.range, 4),
      tilt_values_present: typeSensors.tiltReported,
      tilt_available: typeSensors.tiltConfirmed
    }];
  }));
  const velocity = rawDataPacket.pen_motion
    .filter(item => Number.isFinite(item.instantaneous_pen_velocity_px_per_second))
    .map(item => ({
      timestamp: item.timestamp,
      value_px_per_second: item.instantaneous_pen_velocity_px_per_second,
      value_task_units_per_second: item.instantaneous_pen_velocity_task_units_per_second
    }));
  const acceleration = rawDataPacket.pen_motion
    .filter(item => Number.isFinite(item.instantaneous_pen_acceleration_px_per_second2))
    .map(item => ({
      timestamp: item.timestamp,
      value_px_per_second2: item.instantaneous_pen_acceleration_px_per_second2,
      value_task_units_per_second2: item.instantaneous_pen_acceleration_task_units_per_second2
    }));
  const boundaryDistance = rawDataPacket.task_interaction
    .filter(item => Number.isFinite(item.boundary_distance))
    .map(item => ({ timestamp: item.timestamp, value_task_units: item.boundary_distance }));
  const pauses = rawDataPacket.task_interaction
    .filter(item => Number.isFinite(item.pause_start) && Number.isFinite(item.pause_end))
    .map(item => ({
      start_timestamp: item.pause_start,
      end_timestamp: item.pause_end,
      duration_ms: round(item.pause_end - item.pause_start, 2),
      stroke_id: item.stroke_id
    }));
  const fillPixelMap = fillDensityMapForState(state);

  return {
    direct: {
      sample_count: rawDataPacket.pen_motion.length,
      timestamp_unit: 'milliseconds_from_activity_start',
      position_coordinate_system: 'canvas_css_pixels_from_top_left',
      position_fields: ['x', 'y'],
      pressure_reported: sensors.pressure.reported,
      pressure_available: sensors.pressure.confirmed,
      pressure_range: sensors.pressure.range == null ? null : round(sensors.pressure.range, 4),
      sensor_availability_by_pointer_type: sensorAvailabilityByPointerType,
      contact_states: ['pen_down', 'pen_up'],
      tilt_values_present: sensors.tiltReported,
      tilt_available: sensors.tiltConfirmed
    },
    computed: {
      instantaneous_pen_velocity: velocity,
      instantaneous_pen_acceleration: acceleration,
      distance_to_boundary: boundaryDistance,
      pause_duration: pauses,
      stroke_segmentation: strokeSegmentsForRawData(rawDataPacket.pen_motion),
      stroke_direction_vectors: directionVectorsForRawData(rawDataPacket.pen_motion),
      fill_density_map: fillPixelMap == null ? null : {
        values: fillPixelMap,
        cell_count: fillPixelMap.length,
        cell_step_task_units: 0.025,
        ordering: 'target_cells_row_major',
        coordinate_system: 'task_units_from_canvas_center',
        cells: state.fill.cells.map(cell => ({
          u: round(cell.u, 5),
          v: round(cell.v, 5),
          zone: cell.zone
        }))
      }
    }
  };
}

function nullableMetric(condition, value, digits = 3) {
  return condition && Number.isFinite(value) ? round(value, digits) : null;
}

function buildDerivedMetrics(state) {
  const task = stateAnalysisForExport(state);
  const velocityValuesPx = state.rawData.penMotion
    .map(item => item.instantaneous_pen_velocity_px_per_second)
    .filter(Number.isFinite);
  const velocityValuesTask = state.rawData.penMotion
    .map(item => item.instantaneous_pen_velocity_task_units_per_second)
    .filter(Number.isFinite);
  const accelerationValuesPx = state.rawData.penMotion
    .map(item => item.instantaneous_pen_acceleration_px_per_second2)
    .filter(Number.isFinite);
  const accelerationValuesTask = state.rawData.penMotion
    .map(item => item.instantaneous_pen_acceleration_task_units_per_second2)
    .filter(Number.isFinite);
  const velocityVariation = velocityValuesTask.length > 2
    ? standardDeviation(velocityValuesTask) / Math.max(.000001, average(velocityValuesTask)) * 100
    : null;
  const absoluteAccelerationPx = accelerationValuesPx.map(Math.abs);
  const absoluteAccelerationTask = accelerationValuesTask.map(Math.abs);
  const accelerationVariation = absoluteAccelerationTask.length > 2
    ? standardDeviation(absoluteAccelerationTask) / Math.max(.000001, average(absoluteAccelerationTask)) * 100
    : null;
  const contactVariability = capturedContactGroups(state.rawData.penMotion)
    .map(contact => contact.samples
      .map(item => item.instantaneous_pen_velocity_task_units_per_second)
      .filter(Number.isFinite))
    .filter(values => values.length > 2)
    .map(values => standardDeviation(values) / Math.max(.000001, average(values)) * 100);
  const rawSmoothness = velocityVariation == null
    ? null
    : clamp(100 - Math.min(250, velocityVariation) * .38 - Math.min(250, accelerationVariation || 0) * .12);
  const pauseCount = state.rawData.taskInteraction
    .filter(item => Number.isFinite(item.pause_start) && Number.isFinite(item.pause_end)).length;
  const boundaryDeviation = state.mode === 'dot'
    ? task.meanDeviationTaskUnits
    : state.mode === 'trace' ? task.averageBoundaryDeviationTaskUnits : null;
  const errorEventType = state.mode === 'dot'
    ? 'wrong_sequence'
    : state.mode === 'trace' || state.mode === 'fill' ? 'boundary_violation' : null;
  const errorCount = errorEventType
    ? state.rawData.events.filter(item => item.event_type === errorEventType).length
    : 0;

  return {
    motion_derived_metrics: {
      stroke_variability_percent: nullableMetric(contactVariability.length > 0, average(contactVariability)),
      movement_smoothness_percent: nullableMetric(rawSmoothness != null, rawSmoothness),
      pause_frequency_per_minute: nullableMetric(
        currentElapsed(state) > 0,
        pauseCount / (currentElapsed(state) / 60000)
      ),
      mean_pen_velocity_px_per_second: nullableMetric(velocityValuesPx.length > 0, average(velocityValuesPx)),
      mean_pen_velocity_task_units_per_second: nullableMetric(velocityValuesTask.length > 0, average(velocityValuesTask), 6),
      pen_velocity_variability_percent: nullableMetric(velocityValuesTask.length > 2, velocityVariation),
      mean_pen_acceleration_px_per_second2: nullableMetric(absoluteAccelerationPx.length > 0, average(absoluteAccelerationPx)),
      mean_pen_acceleration_task_units_per_second2: nullableMetric(absoluteAccelerationTask.length > 0, average(absoluteAccelerationTask), 6),
      pen_acceleration_variability_percent: nullableMetric(absoluteAccelerationTask.length > 2, accelerationVariation)
    },
    task_derived_metrics: {
      completion_time_ms: state.completed ? round(currentElapsed(state), 2) : null,
      elapsed_time_ms: round(currentElapsed(state), 2),
      boundary_deviation_task_units: nullableMetric(
        (state.mode === 'dot' && state.dot.segments.length > 0) || (state.mode === 'trace' && task.pointCount > 0),
        boundaryDeviation,
        6
      ),
      shape_similarity_percent: nullableMetric(state.mode === 'trace' && task.pointCount > 0, task.shapeSimilarityPercent),
      coverage_consistency_percent: nullableMetric(state.mode === 'fill' && task.pointCount > 0, task.coverageConsistencyPercent),
      error_count: errorCount
    }
  };
}

function stateAnalysisForExport(state) {
  if (state.mode === 'dot') return calculateDotAnalysis(state);
  if (state.mode === 'trace') return calculateTraceAnalysis(state);
  if (state.mode === 'fill') return calculateFillAnalysis(state);
  return calculateFreeAnalysis(state);
}

function taskObservation(state, analysis = stateAnalysisForExport(state)) {
  const capturedPauseCount = state.rawData.taskInteraction
    .filter(item => Number.isFinite(item.pause_start) && Number.isFinite(item.pause_end)).length;
  if (state.mode === 'dot') {
    return `${state.dot.correctAttempts} of ${state.dot.attempts} attempts followed the expected sequence; ${capturedPauseCount} pauses were recorded.`;
  }
  if (state.mode === 'trace') {
    return `${Math.round(analysis.progress)}% of the boundary was sampled, with a mean deviation of ${analysis.averageBoundaryDeviationPx.toFixed(1)} px.`;
  }
  if (state.mode === 'fill') {
    const violations = state.rawData.events.filter(item => item.event_type === 'boundary_violation').length;
    return `Coverage reached ${Math.round(analysis.fillDensity)}%; ${violations} boundary-crossing episodes were detected.`;
  }
  const capturedStrokes = capturedContactGroups(state.rawData.penMotion).length;
  return `${capturedStrokes} strokes and ${capturedPauseCount} pauses were recorded across ${formatDuration(analysis.drawingTimeMs)}.`;
}

function buildClinicalInterpretation(state, analysis = stateAnalysisForExport(state)) {
  const mapping = MODE_CONFIG[state.mode].clinical;
  return {
    framework_version: 'task-observation-v1',
    status: state.completed ? 'ready_for_clinician_review' : 'collecting',
    supported_clinical_objectives: mapping.objectives,
    supported_clinical_constructs: mapping.constructs,
    evidence_metrics: mapping.evidence,
    task_level_observation: taskObservation(state, analysis),
    normative_comparison_applied: false,
    safety_note: 'Task-level observations only. These measures may support clinician review when combined with appropriate norms and other evidence. They do not diagnose a condition.'
  };
}

function serializeState(state) {
  const analysis = stateAnalysisForExport(state);
  const rawDataPacket = buildRawDataPacket(state);
  const base = {
    mode: state.mode,
    difficultyLevel: state.mode === 'free' ? null : state.level,
    shape: state.mode === 'trace' || state.mode === 'fill' ? state.shape : null,
    status: state.completed ? 'completed' : hasActivityData(state) ? 'in-progress' : 'not-started',
    startedAt: state.startedAt,
    completedAt: state.completedAt,
    durationMs: round(currentElapsed(state), 2),
    inputDevices: [...state.deviceTypes],
    captureContext: {
      canvasAtCaptureStart: state.captureStartedContext,
      canvasCssWidthPxAtExport: round(canvasSize.width, 2),
      canvasCssHeightPxAtExport: round(canvasSize.height, 2),
      devicePixelRatioAtExport: canvasSize.dpr,
      pauseThresholdMs: PAUSE_THRESHOLD_MS,
      rawTimestampUnit: 'milliseconds_from_activity_start',
      rawPositionUnit: 'canvas_css_pixels',
      taskCoordinateSystem: 'origin_at_canvas_center; one_unit_equals_minimum_canvas_dimension',
      boundaryDistanceUnit: 'task_units',
      pressureDefinition: 'normalized PointerEvent pressure; fixed 0.5 fallback values are stored but not treated as confirmed pressure capability',
      tiltDefinition: 'degrees from perpendicular; native PointerEvent altitudeAngle with specification-based tiltX/tiltY spherical conversion fallback',
      scoringVersion: 'browser-heuristics-v4'
    },
    analysis,
    derivedMetrics: buildDerivedMetrics(state),
    measurements: buildMeasurements(state, rawDataPacket),
    clinicalInterpretation: buildClinicalInterpretation(state, analysis),
    PenPadRawDataPacket: rawDataPacket
  };

  if (state.mode === 'dot') {
    return {
      ...base,
      input: {
        dotCount: state.dot.points.length,
        lineAccuracyToleranceTaskUnits: calculateDotAnalysis(state).toleranceTaskUnits,
        dots: state.dot.points.map(point => ({ number: point.number, taskX: round(point.u, 5), taskY: round(point.v, 5) }))
      },
      raw: {
        attempts: state.dot.attempts,
        errors: state.dot.errors,
        connections: state.dot.segments.map(segment => ({
          from: segment.from,
          to: segment.to,
          pauseBeforeMs: round(segment.pauseBeforeMs),
          inStrokePauseDurationsMs: (segment.inStrokePauses || []).map(value => round(value)),
          averageDeviationTaskUnits: round(segment.averageDeviationUnit, 6),
          points: segment.points.map((point, pointIndex) => serializePoint(point, segment.points[pointIndex - 1] || null))
        }))
      }
    };
  }

  if (state.mode === 'trace') {
    return {
      ...base,
      input: {
        shapeBoundaryVector: state.trace.target.map(point => [round(point.u, 5), round(point.v, 5)]),
        toleranceTaskUnits: traceTolerance(state.level)
      },
      raw: {
        startErrors: state.trace.startErrors,
        strokes: state.strokes.map(serializeStroke)
      }
    };
  }

  if (state.mode === 'fill') {
    return {
      ...base,
      input: {
        shapeRegionBoundary: state.fill.target.map(point => [round(point.u, 5), round(point.v, 5)]),
        palette: PALETTE,
        boundaryWidthPxAtExport: [7, 5, 3][state.level - 1],
        boundaryWidthTaskUnits: round(([7, 5, 3][state.level - 1] || 5) / Math.max(1, Math.min(canvasSize.width, canvasSize.height)), 6)
      },
      raw: {
        strokes: state.strokes.map(serializeStroke)
      }
    };
  }

  return {
    ...base,
    raw: {
      strokes: state.strokes.map(serializeStroke)
    }
  };
}

function exportSession() {
  if (activePointerId !== null || activeState.activeStroke || activeState.dot?.activePath) {
    showToast('Lift your pen before exporting the session.', 'error');
    return;
  }
  const activities = Object.values(activityStates).filter(hasActivityData).map(serializeState);
  if (!activities.length) return;
  const payload = {
    app: APP_NAME,
    schemaVersion: 4,
    schema: 'penpad-clinical-data.schema.json',
    exportedAt: new Date().toISOString(),
    storage: 'Local browser session',
    disclaimer: 'Experimental behavioral estimates only; not a medical or psychological assessment.',
    clinicalDataArchitecture: CLINICAL_DATA_ARCHITECTURE,
    activities
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `ic-fa-penpad-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 0);
}

function readInstruction() {
  if (!('speechSynthesis' in window)) {
    showToast('Speech playback is not available in this browser.', 'error');
    return;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(`${$('instructionText').textContent} ${$('instructionHint').textContent}`);
  utterance.rate = .92;
  utterance.pitch = 1;
  window.speechSynthesis.speak(utterance);
}

document.querySelectorAll('.mode-tab').forEach(tab => {
  tab.addEventListener('click', () => switchMode(tab.dataset.mode));
});

$('levelSelect').addEventListener('change', replaceForConfiguration);
$('shapeSelect').addEventListener('change', replaceForConfiguration);
$('resetButton').addEventListener('click', resetActiveState);
$('completeButton').addEventListener('click', () => completeActivity(activeState));
$('exportButton').addEventListener('click', exportSession);
$('viewToggle').addEventListener('click', () => {
  setProductView(activeProductView === 'activity' ? 'medical' : 'activity');
});
$('listenButton').addEventListener('click', readInstruction);
$('undoButton').addEventListener('click', undoStroke);
$('redoButton').addEventListener('click', redoStroke);
$('eraserButton').addEventListener('click', () => {
  activeState.eraser = !activeState.eraser;
  $('eraserButton').classList.toggle('active', activeState.eraser);
  $('eraserButton').setAttribute('aria-pressed', String(activeState.eraser));
});

$('swatches').addEventListener('click', event => {
  const swatch = event.target.closest('[data-color]');
  if (!swatch) return;
  activeState.color = swatch.dataset.color;
  activeState.eraser = false;
  $('eraserButton').classList.remove('active');
  $('eraserButton').setAttribute('aria-pressed', 'false');
  renderSwatches();
});

$('brushSizes').addEventListener('click', event => {
  const brush = event.target.closest('[data-size]');
  if (!brush) return;
  activeState.brushSize = Number(brush.dataset.size);
  renderBrushes();
});

canvas.addEventListener('pointerdown', handlePointerDown);
window.addEventListener('pointermove', handlePointerMove, { passive: false });
window.addEventListener('pointerup', event => handlePointerEnd(event, false), { passive: false });
window.addEventListener('pointercancel', event => handlePointerEnd(event, true), { passive: false });
canvas.addEventListener('lostpointercapture', event => {
  if (event.pointerId === activePointerId) abandonActiveInput('lost_pointer_capture');
});
canvas.addEventListener('contextmenu', event => event.preventDefault());

window.addEventListener('resize', () => {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(setupCanvases);
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    abandonActiveInput('document_hidden');
    pauseTimer(activeState);
    renderNow();
  }
});

window.addEventListener('blur', () => {
  abandonActiveInput('window_blur');
  pauseTimer(activeState);
  renderNow();
});
window.addEventListener('pagehide', () => {
  abandonActiveInput('page_hidden');
  pauseTimer(activeState);
});

setInterval(() => {
  if (activeState?.runningSince) renderAnalysis();
}, 500);

Object.keys(MODE_CONFIG).forEach(mode => {
  activityStates[mode] = createState(mode);
});
activeState = activityStates[activeMode];
const initialProductView = window.location && window.location.hash === '#medical' ? 'medical' : 'activity';
setProductView(initialProductView, { focus: false, scroll: false });
applyModeToUi();
setupCanvases();
