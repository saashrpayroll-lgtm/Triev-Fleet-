import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { transformSync } from 'esbuild';
import { runInNewContext } from 'node:vm';

test('a delayed read cannot undo rider flag cache invalidation', async () => {
    const source = readFileSync(new URL('../src/utils/dbUtils.ts', import.meta.url), 'utf8');
    const { code } = transformSync(source, { loader: 'ts', format: 'cjs' });
    const module = {};
    const pending = [];
    const supabase = {
        from() { return this; },
        select() { return this; },
        range() { return new Promise(resolve => pending.push(resolve)); },
    };
    runInNewContext(code, { module, require: () => ({ supabase }) });
    const { fetchAllRidersPaginated: read, invalidateDbCache } = module.exports;
    const old = read();
    await Promise.resolve();
    invalidateDbCache('riders');
    const fresh = read();
    await Promise.resolve();
    assert.equal(pending.length, 2);
    pending[1]({ data: [{ id: 'a', is_company_tagged: true }] });
    await fresh;
    pending[0]({ data: [{ id: 'a', is_company_tagged: false }] });
    await old;
    assert.equal((await read()).data[0].is_company_tagged, true);
    assert.equal(pending.length, 2);
});
