// SPDX-License-Identifier: MIT OR Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { JsonStore } from '../src/web/shims/store.js';
import { SettingsStore } from '../src/main/settings.js';

test('browser documents can save synchronously and failed saves keep the last value', async (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const data = new Map();
  let blocked = false;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key) => data.get(key) ?? null,
    setItem(key, value) {
      if (blocked) throw new Error('Storage quota exceeded');
      data.set(key, value);
    },
  } });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  const store = new JsonStore('/torflix/queue.json', () => ({}));
  store.saveSync({ version: 2, items: [] });
  assert.equal(store.flush(), store.flush());
  blocked = true;
  assert.throws(() => store.saveSync({ items: ['fixture'] }), /quota/);
  await assert.rejects(store.save({ items: ['fixture'] }, { strict: true }), /quota/);
  assert.deepEqual(store.loadSync(), { version: 2, items: [] });
});

test('web settings only enable index sources supported by the metadata service', async (t) => {
  const profile = await mkdtemp(join(tmpdir(), 'torflix-web-settings-'));
  t.after(() => rm(profile, { recursive: true, force: true }));
  const storage = join(profile, 'downloads');
  const desktop = new SettingsStore(profile, storage);
  desktop.update({ search: { theRarBg: true, hideAdult: false } });
  const web = new SettingsStore(profile, storage, { web: true });
  assert.equal(web.view().settings.search.theRarBg, false);
  assert.equal(web.view().settings.search.hideAdult, true);
  const { search } = web.update({ search: { theRarBg: true, hideAdult: false, knaben: false } }).settings;
  assert.equal(search.theRarBg, false);
  assert.equal(search.hideAdult, true);
  assert.equal(search.knaben, false);
});
