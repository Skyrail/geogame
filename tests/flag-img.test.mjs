import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildFlagImg, questionFlagProps, answerFlagProps, listFlagProps, preloadFlags, QUESTION_LABEL } from '../js/ui/flag-img.js';
import { fakeDoc } from './helpers/fake-dom.mjs';

const doc = fakeDoc();

test('a flag shown as the question has an empty alt and a generic label, never the country', () => {
  const img = buildFlagImg(doc, questionFlagProps('flags/ml.svg'));
  assert.equal(img.tagName, 'IMG');
  assert.equal(img.src, 'flags/ml.svg');
  assert.equal(img.alt, '');
  assert.equal(img.getAttribute('aria-label'), 'Flag to identify');
  assert.equal(QUESTION_LABEL, 'Flag to identify');
  assert.equal(img.getAttribute('role'), 'img');
  assert.doesNotMatch(JSON.stringify(img.attrs) + img.alt + img.src.replace(/flags\/.*/, ''), /Mali/i);
});

test('a flag shown after the answer names its country', () => {
  const props = answerFlagProps('flags/ml.svg', 'Mali');
  assert.equal(props.alt, 'Flag of Mali');
  const img = buildFlagImg(doc, props);
  assert.equal(img.alt, 'Flag of Mali');
  assert.equal(img.getAttribute('aria-label'), null);
});

test('a flag in the missed list has an empty alt (the name is beside it)', () => {
  const img = buildFlagImg(doc, listFlagProps('flags/ml.svg'));
  assert.equal(img.alt, '');
  assert.equal(img.className, 'ep-flag');
  assert.equal(img.getAttribute('aria-label'), null);
});

test('preloadFlags does nothing outside a browser', () => {
  assert.doesNotThrow(() => preloadFlags(['flags/ml.svg']));
});
