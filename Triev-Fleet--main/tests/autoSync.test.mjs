import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { transformSync } from 'esbuild';
import { runInNewContext } from 'node:vm';

test('admin sync respects local and shared intervals, manual refresh and logout', async t => {
    const minute = 60000;
    t.mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: 100 * minute });
    const source = readFileSync(new URL('../src/services/LiveSheetAutoSyncService.ts', import.meta.url), 'utf8');
    const { code } = transformSync(source, { loader: 'ts', format: 'cjs' });
    const module = {};
    let channels = 0, runs = 0;
    const records = {
        rider_import_config: { enabled: true, sheetId: 'test', syncIntervalMinutes: 2 },
        last_sheet_sync_status: { lastSyncTime: new Date(Date.now() - 5 * minute).toISOString() }
    };
    const supabase = {
        channel() { channels++; return this; },
        on() { return this; },
        subscribe() { return this; },
        removeChannel() { channels--; },
        from() { return this; },
        select() { return this; },
        eq(_, key) { return { maybeSingle: async () => ({ data: { value: records[key] } }) }; },
        async upsert({key, value}) { records[key] = value; return {}; }
    };
    const syncGoogleSheet = async () => { runs++; return {total:1}; };
    runInNewContext(code, {
        module, require: () => ({supabase, syncGoogleSheet}), Date, console,
        setTimeout, clearTimeout, setInterval, clearInterval
    });
    const service = module.exports.default;
    assert.equal(channels, 0);
    assert.equal(module.exports.syncMinutes(60), 60);
    await service.initialize('admin', 'Test');
    assert.equal(channels, 1);
    assert.equal(service.getStatus().nextSyncCountdown, 25 * 60);
    await service.executeAutoSync();
    assert.equal(runs, 0);
    records.last_sheet_sync_status.lastSyncTime = new Date(Date.now() + 20 * minute).toISOString();
    t.mock.timers.tick(25 * minute);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(runs, 0);
    t.mock.timers.tick(25 * minute);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(runs, 1);
    await Promise.all([service.executeAutoSync(true), service.executeAutoSync(true)]);
    assert.equal(runs, 2);
    service.destroy();
    t.mock.timers.tick(61 * minute);
    assert.equal(channels, 0);
    assert.equal(runs, 2);
});
