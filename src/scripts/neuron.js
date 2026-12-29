// Draws the neuron's voltage and its input spikes as a scrolling recording.
import { createNeuron, N_EXC, N_INH } from './neuron.js';

const el = (id) => document.getElementById(id);
const canvas = el('trace');
const ctx = canvas.getContext('2d');
const sliders = { excitation: el('excitation'), inhibition: el('inhibition') };
const pauseButton = el('pause');
const readout = el('readout');

const SAMPLE = 0.25; // ms between stored voltages
const SPEED = 0.15; // model ms per real ms
const RATE_WINDOW = 600; // ms used for the firing rate
const V_TOP = 55, V_BOTTOM = -90;

const neuron = createNeuron();
let samples = []; // { v, exc, inh, fired }, one per SAMPLE
let width, height, perMs, colors, font;
let running = !matchMedia('(prefers-reduced-motion: reduce)').matches;
let visible = true;
let frame = 0;

function measure() {
  const ratio = Math.min(2, devicePixelRatio || 1);
  ({ width, height } = canvas.getBoundingClientRect());
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  perMs = width < 760 ? 0.6 : 1; // pixels per model ms
  const style = getComputedStyle(canvas);
  font = `400 16px ${style.fontFamily}`;
  colors = {};
  for (const name of ['spike', 'inhibitory']) {
    canvas.style.color = `var(--${name})`;
    colors[name] = style.color;
  }
  canvas.style.color = '';
}

const shown = () => Math.ceil(width / perMs / SAMPLE) + 2;

function simulate(count) {
  for (let i = 0; i < count; i++) samples.push(neuron.advance(SAMPLE));
  const keep = Math.max(shown(), RATE_WINDOW / SAMPLE);
  if (samples.length > keep * 2) samples = samples.slice(-keep);
}

// Fill the whole recording at the current input rates.
function refill() {
  neuron.advance(200);
  samples = [];
  simulate(Math.max(shown(), RATE_WINDOW / SAMPLE));
}

function draw() {
  const inputs = Math.min(110, height * 0.3);
  const row = inputs / (N_EXC + N_INH * 2 + 2);
  const traceHeight = height - inputs - 14;
  const y = (v) => ((V_TOP - v) / (V_TOP - V_BOTTOM)) * traceHeight;
  const recent = samples.slice(-shown());
  const x = (i) => width - (recent.length - 1 - i) * SAMPLE * perMs;

  const top = traceHeight + 14;

  // The scale bar and labels sit in a margin; the recording runs to the right edge.
  const narrow = width < 760;
  const left = narrow ? 20 : Math.min(64, width * 0.04);
  const barMs = narrow ? 50 : 100;
  const start = left + (narrow ? 52 : barMs * perMs + 28);

  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.beginPath();
  ctx.rect(start, 0, width - start, height);
  ctx.clip();

  ctx.fillStyle = colors.spike;
  recent.forEach((s, i) => {
    for (const k of s.exc) ctx.fillRect(x(i), top + k * row, 1.5, Math.max(2, row * 0.9));
  });
  ctx.fillStyle = colors.inhibitory;
  recent.forEach((s, i) => {
    for (const k of s.inh) ctx.fillRect(x(i), top + (N_EXC + 2 + k * 2) * row, 2, Math.max(3, row * 1.3));
  });

  ctx.strokeStyle = colors.spike;
  ctx.lineWidth = 1.75;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  recent.forEach((s, i) => ctx.lineTo(x(i), y(s.v)));
  ctx.stroke();
  ctx.restore();

  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(left, y(10));
  ctx.lineTo(left, y(-30));
  ctx.lineTo(left + barMs * perMs, y(-30));
  ctx.stroke();
  ctx.font = font;
  ctx.fillStyle = colors.spike;
  ctx.fillText('40 mV', left + (narrow ? 0 : 8), y(10) + (narrow ? -8 : 12));
  ctx.fillText(`${barMs} ms`, left, y(-30) + 18);
  if (!narrow) {
    ctx.fillText('Excitatory', left, top + (N_EXC / 2) * row + 5);
    ctx.fillStyle = colors.inhibitory;
    ctx.fillText('Inhibitory', left, top + (N_EXC + 2 + N_INH) * row + 5);
  }
}

function describe() {
  const recent = samples.slice(-RATE_WINDOW / SAMPLE);
  const count = recent.filter((s) => s.fired).length;
  const hz = Math.round(count / (RATE_WINDOW / 1000));
  readout.textContent = `Firing rate: ${hz} Hz`;
}

let last = 0, owed = 0, sinceText = 0;
function tick(now) {
  frame = requestAnimationFrame(tick);
  const elapsed = Math.min(now - last, 50);
  last = now;
  owed += elapsed * SPEED;
  const due = Math.floor(owed / SAMPLE);
  owed -= due * SAMPLE;
  simulate(due);
  draw();
  if ((sinceText += elapsed) > 500) { sinceText = 0; describe(); }
}

function update() {
  cancelAnimationFrame(frame);
  pauseButton.textContent = running ? 'Pause' : 'Play';
  if (running && visible && !document.hidden) {
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
}

function readSliders() {
  for (const [name, input] of Object.entries(sliders)) {
    neuron[name] = Number(input.value);
    el(`${name}-value`).textContent = `${input.value} Hz`;
    input.setAttribute('aria-valuetext', `${input.value} hertz per synapse`);
  }
}

for (const input of Object.values(sliders)) {
  input.addEventListener('input', () => {
    readSliders();
    // Paused, or reduced motion: show the new steady state at once.
    if (!running) { refill(); draw(); describe(); }
  });
}
pauseButton.addEventListener('click', () => { running = !running; update(); });
document.addEventListener('visibilitychange', update);
new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }).observe(canvas);
new ResizeObserver(() => {
  measure();
  if (samples.length < shown()) refill();
  draw();
}).observe(canvas);

measure();
readSliders();
refill();
draw();
describe();
update();

// Canvas text does not wait for web fonts, so redraw once the font arrives.
document.fonts?.load(font).then(draw);
