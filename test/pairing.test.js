'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { AristonAuthError, AristonConnectionError } = require('../lib/aristonClient');
const { zoekAccount } = require('../lib/pairing');

const BRANDS = [{ id: 'atag', name: 'ATAG Zone' }, { id: 'ariston', name: 'Ariston NET' }];

function client({ login, plants = [], velis }) {
  return {
    async login() { if (login) throw login; },
    async getPlants() { return plants; },
    async _request(method, path) {
      if (path !== 'velis/plants') throw new Error('onverwacht pad');
      if (velis instanceof Error) throw velis;
      return velis;
    },
  };
}

async function run(perMerk) {
  const logs = [];
  const result = await zoekAccount({
    brands: BRANDS,
    makeClient: (b) => client(perMerk[b.id]),
    log: (m) => logs.push(m),
  });
  return { result, logs };
}

test('het tweede merk wint als het eerste de login weigert, en beide pogingen staan in het log', async () => {
  const { result, logs } = await run({
    atag: { login: new AristonAuthError('nee') },
    ariston: { plants: [{ gw: 'X' }] },
  });
  assert.equal(result.status, 'ok');
  assert.equal(result.brand.id, 'ariston');
  assert.equal(logs.length, 2);
  assert.match(logs[0], /ATAG Zone weigert/);
  assert.match(logs[1], /Ariston NET ingelogd, 1 installatie/);
});

test('alleen weigeringen geeft auth en een logregel', async () => {
  const { result, logs } = await run({
    atag: { login: new AristonAuthError('nee') },
    ariston: { login: new AristonAuthError('nee') },
  });
  assert.equal(result.status, 'auth');
  assert.match(logs.at(-1), /geen enkel portal/);
});

test('een verbindingsfout zonder geslaagde login geeft verbinding', async () => {
  const { result } = await run({
    atag: { login: new AristonConnectionError('timeout') },
    ariston: { login: new AristonAuthError('nee') },
  });
  assert.equal(result.status, 'verbinding');
  assert.equal(result.error.message, 'timeout');
});

test('ingelogd zonder installaties telt de Velis-boilers', async () => {
  const { result, logs } = await run({ atag: { plants: [], velis: [{ gw: 'V' }] } });
  assert.equal(result.status, 'geen_installaties');
  assert.equal(result.velis, 1);
  assert.match(logs[0], /0 installaties \(Velis\/Lydos-boilers: 1\)/);
});

test('een mislukte Velis-vraag telt als nul', async () => {
  const { result } = await run({ atag: { plants: [], velis: new Error('500') } });
  assert.equal(result.status, 'geen_installaties');
  assert.equal(result.velis, 0);
});

test('het log bevat nooit e-mail of wachtwoord', async () => {
  const { logs } = await run({
    atag: { login: new AristonConnectionError('ECONNRESET') },
    ariston: { plants: [{ gw: 'X' }] },
  });
  assert.ok(logs.every((l) => !/@|wachtwoord|password/i.test(l)));
});
