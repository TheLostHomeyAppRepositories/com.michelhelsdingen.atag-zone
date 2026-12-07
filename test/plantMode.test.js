'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { offeredPlantModes, plantModeCode, plantModeFromData } = require('../lib/plantMode');

const plant = (value, options) => ({ items: [{ id: 'PlantMode', zone: 0, value, options }] });

// Uitgelezen op 28-11-2026 bij een ATAG lucht/water-warmtepomp met koeling.
const HEAT_PUMP = plant(1, [0, 1, 2, 3, 5]);
// De gasketel uit NOTES.md.
const GAS_BOILER = plant(1, [0, 1, 2, 5]);

test('de actieve systeemstand komt uit PlantMode', () => {
  assert.equal(plantModeFromData(HEAT_PUMP), 'winter');
  assert.equal(plantModeFromData(plant(3, [0, 1, 2, 3, 5])), 'cooling');
  assert.equal(plantModeFromData(plant(0, [0, 1])), 'summer');
});

test('zonder PlantMode of bij een onbekende code is de stand null', () => {
  assert.equal(plantModeFromData(null), null);
  assert.equal(plantModeFromData({ items: [] }), null);
  assert.equal(plantModeFromData(plant(null, [0, 1])), null);
  assert.equal(plantModeFromData(plant(9, [0, 1])), null);
});

test('alleen de standen die het toestel aanbiedt', () => {
  assert.deepEqual(offeredPlantModes(HEAT_PUMP), ['summer', 'winter', 'heating_only', 'cooling', 'off']);
  assert.deepEqual(offeredPlantModes(GAS_BOILER), ['summer', 'winter', 'heating_only', 'off']);
  assert.deepEqual(offeredPlantModes({ items: [] }), []);
});

test('de actieve stand staat altijd in de lijst', () => {
  assert.deepEqual(offeredPlantModes(plant(6, [0, 1])), ['summer', 'winter', 'holiday']);
});

test('schrijven geeft de code van de gekozen stand', () => {
  assert.equal(plantModeCode(HEAT_PUMP, 'cooling'), 3);
  assert.equal(plantModeCode(HEAT_PUMP, 'summer'), 0);
});

test('een stand die het toestel niet aanbiedt wordt geweigerd', () => {
  assert.throws(() => plantModeCode(GAS_BOILER, 'cooling'), /kent deze systeemstand niet/);
  assert.throws(() => plantModeCode(HEAT_PUMP, 'cooling_only'), /kent deze systeemstand niet/);
  assert.throws(() => plantModeCode(plant(1, undefined), 'winter'), /kent deze systeemstand niet/);
});

test('vakantie, onbekende standen en ontbrekende data worden geweigerd', () => {
  assert.throws(() => plantModeCode(plant(6, [0, 1, 6]), 'holiday'), /einddatum/);
  assert.throws(() => plantModeCode(HEAT_PUMP, 'raar'), /Onbekende systeemstand/);
  assert.throws(() => plantModeCode(null, 'winter'), /nog niet bekend/);
});
