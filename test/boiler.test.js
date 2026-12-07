'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  FEATURES_MAX_AGE_MS,
  boilerActiveFromData,
  boilerStateMatches,
  featuresNeedRefresh,
} = require('../lib/boiler');

test('trigger vuurt alleen als de gekozen stand overeenkomt', () => {
  assert.equal(boilerStateMatches({ state: 'on' }, { state: 'on' }), true);
  assert.equal(boilerStateMatches({ state: 'on' }, { state: 'off' }), false);
  assert.equal(boilerStateMatches({ state: 'off' }, { state: 'on' }), false);
});

test('boiler_active komt uit IsFlameOn', () => {
  const data = { items: [{ id: 'IsFlameOn', value: 1 }, { id: 'IsHeatingPumpOn', value: 0 }] };
  assert.equal(boilerActiveFromData(data), true);
  assert.equal(boilerActiveFromData({ items: [{ id: 'IsFlameOn', value: 0 }, { id: 'IsHeatingPumpOn', value: 1 }] }), false);
});

test('boiler_active valt terug op IsHeatingPumpOn zonder IsFlameOn', () => {
  assert.equal(boilerActiveFromData({ items: [{ id: 'IsHeatingPumpOn', value: 1 }] }), true);
  assert.equal(boilerActiveFromData({ items: [{ id: 'IsHeatingPumpOn', value: 0 }] }), false);
  assert.equal(boilerActiveFromData({ items: [{ id: 'IsFlameOn', value: null }, { id: 'IsHeatingPumpOn', value: 1 }] }), true);
});

test('boiler_active is null als beide ontbreken', () => {
  assert.equal(boilerActiveFromData({ items: [] }), null);
  assert.equal(boilerActiveFromData(null), null);
});

test('features worden ververst na zes uur of als ze leeg zijn', () => {
  const now = 1_000_000_000;
  assert.equal(featuresNeedRefresh({}, now, now), true);
  assert.equal(featuresNeedRefresh({ zones: [1] }, now - 1000, now), false);
  assert.equal(featuresNeedRefresh({ zones: [1] }, now - FEATURES_MAX_AGE_MS, now), true);
});
