import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nextStep, sliderCss } from './slider.ts';

test('the pass through a slider goes step by step to its last step and ends there', () => {
  const values = [];
  for (let value = 0, next; (next = nextStep(value, 10, 1)) !== null; value = next) values.push(next);
  assert.deepEqual(values, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.equal(nextStep(10, 10, 1), null);
  // a step that would pass the end stops at it, and a slider without a step counts by one
  assert.equal(nextStep(9, 10, 4), 10);
  assert.equal(nextStep(3, 10, 0), 4);
  assert.equal(nextStep(3, 10, Number.NaN), 4);
});

test('the names of the ends stand beside the slider, and its own label stays for a screen reader', () => {
  assert.match(sliderCss, /::before \{ content: var\(--end-first\); \}/);
  assert.match(sliderCss, /::after \{ content: var\(--end-last\); \}/);
  // hidden to the eye only: not display: none, which would take the slider's name away
  const label = /\.field \.k \{([^}]*)\}/.exec(sliderCss)[1];
  assert.match(label, /clip-path/);
  assert.doesNotMatch(label, /display:\s*none/);
});
