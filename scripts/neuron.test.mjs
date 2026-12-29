import test from 'node:test';
import assert from 'node:assert/strict';
import { createNeuron, mgBlock, params } from '../src/scripts/neuron.js';

// Repeatable random numbers, so the tests do not depend on luck.
const seeded = (a = 1) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
function rate(settings, options = {}) {
  const cell = Object.assign(createNeuron({ random: seeded(), ...options }), settings);
  cell.advance(300);
  let count = 0;
  for (let i = 0; i < 20000; i++) count += cell.advance(0.25).fired;
  return count / 5;
}

test('rests near the leak potential with no input', () => {
  const cell = Object.assign(createNeuron(), { excitation: 0, inhibition: 0 });
  cell.advance(500);
  assert.ok(Math.abs(cell.v - params.EL) < 1);
  assert.equal(rate({ excitation: 0, inhibition: 20 }), 0);
});
test('fires overshooting spikes', () => {
  const cell = Object.assign(createNeuron(), { excitation: 0, inhibition: 0, current: 2 });
  let peak = -100;
  for (let i = 0; i < 2000; i++) peak = Math.max(peak, cell.advance(0.1).v);
  assert.ok(peak > 30 && peak < params.ENa);
});
test('excitation raises the rate and inhibition lowers it', () => {
  const base = rate({ excitation: 5, inhibition: 20 });
  assert.ok(base > 3);
  assert.ok(rate({ excitation: 10, inhibition: 20 }) > base * 1.5);
  assert.ok(rate({ excitation: 5, inhibition: 60 }) < base / 2);
});
test('the timestep is small enough', () => {
  const settings = { excitation: 0, inhibition: 0, current: 1 };
  assert.ok(Math.abs(rate(settings) - rate(settings, { dt: 0.0025 })) <= 0.4);
});
test('magnesium blocks NMDA receptors at rest and releases on depolarization', () => {
  assert.ok(mgBlock(-67) < 0.1 && mgBlock(0) > 0.7);
});
