import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { area, burnedAt, burns, dayAt, depth, glow, LAYERS, LEFT_OUT, line, methodsOf, PULSE, pulseAt, queryAt, scales, STARTS_WITH, valueAt } from './guidance.ts';

const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
const data = read('../../data/guidance.json');
const scene = read('../../../public/research/guidance.tys');

// node scripts/research/export-scenes.mjs writes both
test('the numbers of the strip belong to the scene: its clock, its tick boxes, its handover', () => {
  assert.equal(data.duration, scene.clock.seconds);
  assert.equal(data.clock.length, scene.clock.keys.length);
  const toggles = scene.controls.filter((control) => control.kind === 'toggle');
  assert.deepEqual(data.methods.map((method) => method.id), toggles.map((toggle) => toggle.variable));
  for (const method of data.methods) assert.equal(method.on, scene.variables[method.id].default);
  assert.equal(data.handover, scene.stages.find((stage) => stage.id === 'handover').at);
  // every curve is in order of time; the flight starts where the outage ends, with the first query, and ends on arrival
  for (const curve of [data.flown, data.nominal]) {
    for (let i = 1; i < curve.length; i++) assert.ok(curve[i][0] > curve[i - 1][0]);
  }
  assert.equal(data.flown[0][0], data.outage.to);
  assert.equal(data.queries[0].day, data.outage.to);
  assert.equal(data.queries[0].at, data.handover);
  assert.equal(data.flown.at(-1)[0], data.arrival.day);
  assert.ok(data.arrival.at < data.duration);
});

test('the page shows the scene\'s methods but the ones it leaves out, and the fuel of those that arrive', () => {
  const methods = methodsOf(data);
  assert.equal(methods.length, data.methods.length - LEFT_OUT.length);
  assert.ok(methods.every((method) => !LEFT_OUT.includes(method.id)));
  assert.equal(methods[0].id, 'refined');
  assert.equal(methods[0].label, 'Guidance network');
  // the page starts with the two methods that arrive, not with the scene file's two
  assert.deepEqual(methods.filter((method) => method.on).map((method) => method.id), STARTS_WITH);
  assert.deepEqual(STARTS_WITH, methods.filter((method) => method.arrives).map((method) => method.id));
  for (const method of methods) {
    assert.equal(method.arrives, method.error <= data.facts.tolerance);
    if (!method.arrives) {
      assert.ok(method.fuel === undefined && method.arrival === undefined);
      continue;
    }
    // a bar is a share of a track that stands for the nominal plan's fuel
    assert.ok(method.fuel > 0 && method.fuel < 100, `${method.id} adds ${method.fuel} %`);
    assert.ok(method.arrival.at > data.handover && method.arrival.at <= data.duration);
    assert.ok(Math.abs(dayAt(data.clock, method.arrival.at) - method.arrival.day) < 2e-3);
    // its bar fills from the end of the outage to its arrival, and never empties
    const { burn } = method;
    assert.deepEqual(burn[0], [data.outage.to, 0]);
    assert.deepEqual(burn.at(-1), [method.arrival.day, 1]);
    for (let i = 1; i < burn.length; i++) assert.ok(burn[i][0] > burn[i - 1][0] && burn[i][1] >= burn[i - 1][1]);
    assert.equal(burnedAt(method, 0), 0);
    assert.equal(burnedAt(method, data.outage.to), 0);
    assert.equal(burnedAt(method, method.arrival.day), 1);
    assert.equal(burnedAt(method, method.arrival.day + 5), 1);
    const half = burnedAt(method, (data.outage.to + method.arrival.day) / 2);
    assert.ok(half > 0 && half < 1);
  }
  assert.equal(burnedAt({}, 10), 0);
  // the strip follows the first method, the guidance network
  assert.deepEqual(methods[0].arrival, data.arrival);
  // what the page's text says: two methods arrive, and the network adds half the fuel of the other
  const arriving = methods.filter((method) => method.arrives);
  assert.deepEqual(arriving.map((method) => method.id), ['refined', 'resolve']);
  assert.equal(Math.round(arriving[0].fuel), 34);
  assert.equal(Math.round(arriving[1].fuel), 68);
});

test('the clock gives the day of the flight, and every query and the arrival are on it', () => {
  const { clock, queries, arrival } = data;
  assert.equal(dayAt(clock, 0), 0);
  assert.equal(dayAt(clock, data.duration), clock.at(-1)[1]);
  for (const { at, day } of [...queries, arrival]) assert.ok(Math.abs(dayAt(clock, at) - day) < 2e-3, `${at} s is not day ${day}`);
  for (let k = 1; k < queries.length; k++) {
    assert.ok(queries[k].at > queries[k - 1].at);
    // a pulse is over before the next query
    assert.ok(queries[k].at - queries[k - 1].at > PULSE);
  }
});

test('the latest query and its pulse', () => {
  const { queries } = data;
  assert.equal(queryAt(queries, 0), -1);
  assert.equal(queryAt(queries, queries[0].at), 0);
  assert.equal(queryAt(queries, queries[3].at + 0.01), 3);
  assert.equal(queryAt(queries, data.duration), queries.length - 1);
  assert.equal(pulseAt(queries, 0), null);
  assert.equal(pulseAt(queries, queries[2].at), 0);
  assert.ok(Math.abs(pulseAt(queries, queries[2].at + PULSE / 2) - 0.5) < 1e-9);
  assert.equal(pulseAt(queries, queries[2].at + PULSE), null);
});

test('the pulse runs from the inputs of the network to its outputs and goes out', () => {
  const last = LAYERS.length - 1;
  assert.equal(glow(null, 0), 0);
  assert.equal(glow(0, 0), 1);
  assert.equal(glow(0, last), 0);
  assert.ok(glow(0.7, last) === 1 && glow(0.7, 0) === 0);
  assert.equal(glow(0.8, last), 1, 'the outputs do not stay lit');
  assert.ok(glow(0.95, last) < 0.5);
  for (const place of [0, 0.5, 1, 1.5, 2, 2.5, 3]) {
    for (let phase = 0; phase < 1; phase += 0.05) {
      const g = glow(phase, place);
      assert.ok(g >= 0 && g <= 1);
    }
  }
});

test('the plot holds both curves and ends with the nominal plan, and the engine fires where the flight is positive', () => {
  const scale = scales(data);
  const { days, top, bottom } = scale;
  assert.equal(days, data.nominal.at(-1)[0]);
  assert.ok(days >= data.arrival.day);
  assert.ok(bottom < 0 && top > 0);
  for (const curve of [data.flown, data.nominal]) {
    for (const [day, value] of curve) assert.ok(day <= days && value < top && value > bottom);
  }
  assert.equal(depth(scale, top), 0);
  assert.equal(depth(scale, bottom), 1);
  assert.ok(depth(scale, 0) > 0.5, 'zero is not in the lower half of the plot');
  const spans = burns(data.flown);
  assert.ok(spans.length >= 1);
  for (const [from, to] of spans) {
    assert.ok(to > from && from >= data.outage.to && to <= data.arrival.day);
    assert.ok(valueAt(data.flown, (from + to) / 2) > 0);
  }
});

test('paths are drawn through the points they are given', () => {
  const point = (day, value) => [day * 10, 50 - value * 10];
  const curve = [[0, 1], [1, -1], [3, 1]];
  assert.equal(line(curve, point), 'M0.0,40.0L10.0,60.0L30.0,40.0');
  assert.deepEqual(burns(curve), [[0, 0.5], [2, 3]]);
  assert.equal(area(curve, point), 'M0.0,50.0L0.0,40.0L5.0,50.0ZM20.0,50.0L30.0,40.0L30.0,50.0Z');
  assert.equal(valueAt(curve, 2), 0);
  assert.equal(valueAt(curve, -1), 1);
  assert.equal(valueAt(curve, 9), 1);
});
