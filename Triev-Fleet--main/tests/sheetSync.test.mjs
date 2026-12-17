import test from 'node:test';
import assert from 'node:assert/strict';
import sync from '../api/cron-live-sheet-sync.js';

test('scheduled sync only writes real changes after database phone formatting', async t => {
    process.env.VITE_SUPABASE_URL = 'https://mock.invalid';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'mock';
    const rider = {
        id: '1', triev_id: 'T1', rider_name: 'Sample', status: 'active', client_name: 'Other',
        team_leader_id: '2', team_leader_name: 'Arun',
        mobile_number: '+919876543210', allotment_date: '2025-01-01'
    };
    let phone = '9876543210';
    const writes = [];
    t.mock.method(globalThis, 'fetch', async (input, init = {}) => {
        const url = new URL(input);
        if (url.hostname === 'docs.google.com') {
            return new Response('TriEVRiderID,Rider Name,MobileNo,TL Name,Reporting Manager,Registered Date\nT1,Sample,' + phone + ',Arun,Manager,2025-01-01');
        }
        const table = url.pathname.split('/').pop();
        if (init.method === 'PATCH' && table === 'riders') {
            const patch = JSON.parse(init.body);
            writes.push(patch);
            Object.assign(rider, patch);
            if (patch.mobile_number) rider.mobile_number = '+91' + patch.mobile_number;
        }
        if (init.method !== 'GET') return new Response(null, { status: 204 });
        if (table === 'users') return Response.json([{id:'2', full_name:'Arun',role:'teamLeader',reporting_manager:'Manager'}]);
        if (table === 'riders') return Response.json([rider]);
        const value = {enabled:true, sheetId:'test'};
        return Response.json(url.searchParams.get('key') === 'eq.rider_import_config' ? [{value}] : []);
    });
    async function run() {
        const result = await sync({});
        assert.equal(result.success, true);
        assert.equal(result.summary.failed, 0);
        assert.equal(result.summary.success, 1);
    }
    await run();
    assert.deepEqual(writes, []);
    phone = '9876543211';
    await run();
    assert.equal(writes[0].mobile_number, phone);
    await run();
    assert.equal(writes.length, 1);
    phone = '';
    await run();
    assert.equal(writes.length, 1);
    assert.equal(rider.allotment_date, '2025-01-01');
    rider.allotment_date = null;
    await run();
    assert.ok(writes[1].allotment_date.startsWith('2025-01-01'));
    await run();
    assert.equal(writes.length, 2);
});
