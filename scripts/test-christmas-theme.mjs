import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { decemberWindow, resolveChristmasDisplay } from '../src/features/christmas/calendar.js';

test('December starts and ends at midnight in Vietnam each year', () => {
  for (const year of [2026, 2027, 2028]) {
    const start = Date.UTC(year, 10, 30, 17);
    const end = Date.UTC(year, 11, 31, 17);
    assert.deepEqual(decemberWindow(start - 1), { inDecember: false, nextChange: start });
    assert.deepEqual(decemberWindow(start), { inDecember: true, nextChange: end });
    assert.equal(decemberWindow(end - 1).inDecember, true);
    assert.deepEqual(decemberWindow(end), { inDecember: false, nextChange: Date.UTC(year + 1, 10, 30, 17) });
  }
});

test('published mode and local preview resolve independently', () => {
  for (const december of [true, false]) {
    assert.equal(resolveChristmasDisplay('on', december, false), 'on');
    assert.equal(resolveChristmasDisplay('off', december, false), 'off');
    assert.equal(resolveChristmasDisplay('auto', december, false), december ? 'on' : 'off');
    assert.equal(resolveChristmasDisplay(null, december, false), 'off');
    assert.equal(resolveChristmasDisplay('off', december, true), 'preview');
  }
});

const storeSource = readFileSync('src/utils/novemberHomeTheme.js', 'utf8')
  .replace(/^import .*;\n/gm, '').replace(/export /g, '');
const november = { november_home_enabled: true, november_avatar_url: '', updated_at: '2026-11-28T12:00:00Z' };
function openStore(client) {
  const cache = new Map();
  const context = vm.createContext({
    getRuntimeClient: () => client,
    window: new EventTarget(), Event, CustomEvent,
    localStorage: { getItem: key => cache.get(key), setItem: (key, value) => cache.set(key, value) },
  });
  return vm.runInContext(storeSource + '\n({loadNovemberHomeTheme, getNovemberHomeTheme, saveNovemberAvatar, saveChristmasMode})', context);
}
const selectRow = read => ({ eq: () => ({ maybeSingle: read }) });

test('late reads, earlier seasonal RPCs and unconfirmed writes preserve the last confirmed mode', async () => {
  let resolveRead;
  let rejectWrite = false;
  const store = openStore({
    from: () => ({
      select: () => selectRow(() => new Promise(resolve => { resolveRead = resolve; })),
      update: patch => ({
        eq: () => ({ select: () => ({ maybeSingle: async () => rejectWrite ? { data: null } : {
          data: { ...november, ...patch, updated_at: '2026-11-29T12:00:00Z' },
        } }) }),
      }),
    }),
    rpc: async (_, args) => ({ data: [{ ...november, november_avatar_url: args.p_url, updated_at: '2026-11-30T12:00:00Z' }] }),
  });
  const loading = store.loadNovemberHomeTheme();
  assert.equal((await store.saveChristmasMode('off')).ok, true);
  resolveRead({ data: { ...november, christmas_mode: 'auto' } });
  await loading;
  assert.equal((await store.saveNovemberAvatar('portrait')).ok, true);
  rejectWrite = true;
  assert.equal((await store.saveChristmasMode('on')).ok, false);
  const current = store.getNovemberHomeTheme();
  assert.equal(current.christmasMode, 'off');
  assert.equal(current.christmasVerified, true);
  assert.equal(current.enabled, true);
  assert.equal(current.avatarUrl, 'portrait');
});

test('a deployment without the new column can still read its existing theme settings', async () => {
  const requests = [];
  const store = openStore({
    from: () => ({ select: fields => selectRow(async () => {
      requests.push(fields);
      if (fields.includes('christmas_mode')) return { error: { code: '42703', message: 'column christmas_mode does not exist' } };
      return { data: november };
    }) }),
  });
  assert.equal((await store.loadNovemberHomeTheme()).ok, true);
  assert.equal((await store.loadNovemberHomeTheme()).ok, true);
  assert.equal(requests.length, 3);
  assert.equal(requests.filter(fields => fields.includes('christmas_mode')).length, 1);
  assert.equal(store.getNovemberHomeTheme().christmasVerified, false);
  assert.equal(store.getNovemberHomeTheme().enabled, true);
});
