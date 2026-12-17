import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSync } from 'esbuild';
import { createClient } from '@supabase/supabase-js';
import { createRequire } from 'node:module';

const bundle = buildSync({
    stdin: {
        contents: "export * from './src/utils/reportUtils'; export * from './src/utils/reportLedger';",
        resolveDir: process.cwd(),
    },
    bundle: true, platform: 'node', format: 'cjs', write: false,
    external: ['@/config/supabase', 'date-fns'],
});
const load = createRequire(import.meta.url);
const module = {};
let requests = [];
const supabase = createClient('https://reports.invalid', 'test', {
    global: { fetch: async input => {
        const url = new URL(input);
        requests.push(url.searchParams);
        const offset = Number(url.searchParams.get('offset'));
        return Response.json(Array.from({length: offset === 0 ? 1000 : 1}, (_, i) => ({amount: offset + i})));
    } },
});
new Function('module', 'require', bundle.outputFiles[0].text)(module,
    name => name === '@/config/supabase' ? {supabase} : load(name));
const { reportLedger, generateRevenueReport, generateDefaulterReport } = module.exports;

test('empty TL scope makes no requests, scoped ledger reads past the first page', async () => {
    const day = new Date(2026, 0, 1);
    assert.deepEqual(await reportLedger('revenue', day, day, []), []);
    assert.equal(requests.length, 0);
    const rows = await reportLedger('revenue', day, day, ['tl1']);
    assert.equal(rows.length, 1001);
    assert.equal(rows.at(-1).amount, 1000);
    assert.equal(requests.length, 2);
    for (const query of requests) {
        assert.match(query.get('select'), /rider:riders!inner/);
        assert.equal(query.get('rider.team_leader_id'), 'in.(tl1)');
        assert.match(query.get('or'), /transaction_date.is.null/);
    }
});

test('revenue includes spaced and underscored credits, ignores debits and handles backdated billing', () => {
    const day = new Date(2026, 0, 1);
    const entries = [
        { amount: 120, mode: 'ADD', transaction_type: 'DAILY COLLECTION' },
        { amount: 40, mode: 'ADD', transaction_type: 'RENT_COLLECTION' },
        { amount: 30, mode: 'SUBTRACT', transaction_type: 'COLLECTION' },
        { amount: 100, mode: 'SUBTRACT', transaction_type: 'SYSTEM_RENT_CHARGE' },
    ].map(row => ({...row, transaction_date: day, created_at: new Date(2026, 1, 1)}));
    const total = generateRevenueReport(entries, day, day).at(-1);
    assert.equal(total.Collection, 160);
    assert.equal(total['Billing (Rent)'], 100);
    assert.equal(total['Net Flow'], 60);
});

test('defaulter threshold includes boundary, highest debt first', () => {
    const riders = [-999, -1000, -1500].map(walletAmount => ({riderName:'Test', walletAmount}));
    const rows = generateDefaulterReport(riders, -1000);
    assert.deepEqual(rows.map(row => row['Wallet Balance']), [-1500, -1000]);
});
