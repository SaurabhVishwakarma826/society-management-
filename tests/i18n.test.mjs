import assert from 'node:assert/strict';
import { test } from 'node:test';

function flat(o, at = '', out = {}) {
  for (const [k, v] of Object.entries(o)) typeof v === 'object' ? flat(v, `${at}${k}.`, out) : (out[at + k] = v);
  return out;
}
const slots = (s) => [...s.matchAll(/{{\s*(\w+)/g)].map((m) => m[1]).sort().join();
for (const name of ['common', 'member', 'officer']) {
  const { default: words } = await import(`../src/i18n/${name}.ts`);
  const en = flat(words.en);
  for (const lang of ['hi', 'mr']) test(`${name}: ${lang} is complete`, () => {
    const other = flat(words[lang]);
    assert.deepEqual(Object.keys(other).sort(), Object.keys(en).sort());
    for (const k of Object.keys(en)) {
      assert.ok(other[k].trim(), `${k} is empty`);
      assert.equal(slots(other[k]), slots(en[k]), `${k} has different {{values}}`);
    }
  });
}
