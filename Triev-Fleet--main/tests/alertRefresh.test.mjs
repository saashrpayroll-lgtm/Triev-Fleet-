import test from 'node:test';
import assert from 'node:assert/strict';
import { watchAlertRefresh } from '../src/utils/alertRefresh.ts';

test('batch rider events, defer hidden updates and stop on unmount', async t => {
    t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
    globalThis.document = new EventTarget();
    t.after(() => { delete globalThis.document; });
    let calls = 0;
    const alerts = watchAlertRefresh(async () => { calls++; });
    await Promise.resolve();
    for (let i = 0; i < 1000; i++) alerts.invalidate();
    t.mock.timers.tick(5000);
    assert.equal(calls, 2);
    await Promise.resolve();
    document.hidden = true;
    alerts.invalidate();
    t.mock.timers.tick(610000);
    assert.equal(calls, 2);
    document.hidden = false;
    document.dispatchEvent(new Event('visibilitychange'));
    t.mock.timers.tick(5000);
    assert.equal(calls, 3);
    await Promise.resolve();
    alerts.invalidate();
    alerts.stop();
    t.mock.timers.tick(610000);
    assert.equal(calls, 3);
});

test('queue one follow-up during an outstanding request', async t => {
    t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
    globalThis.document = new EventTarget();
    t.after(() => { delete globalThis.document; });
    let finish;
    let calls = 0;
    const alerts = watchAlertRefresh(() => new Promise(resolve => {
        calls++;
        finish = resolve;
    }));
    alerts.invalidate();
    alerts.invalidate();
    t.mock.timers.tick(20000);
    assert.equal(calls, 1);
    finish();
    await Promise.resolve();
    t.mock.timers.tick(5000);
    assert.equal(calls, 2);
    alerts.stop();
    finish();
});
