import test from 'node:test';
import assert from 'node:assert/strict';
import { activeMatrixRiders, readExclusions } from '../src/utils/matrixExclusions.ts';

const riders = [
    { id: 1, status: 'active', chassis_number: ' p6dsvfmsp123 ', wallet: -50 },
    { id: 2, status: 'Active', chassisNumber: 'P6DSVFMSP002', wallet: 100 },
    { id: 3, status: 'active', chassis_number: 'XP6DSVFMSP', wallet: -20 },
    { id: 4, status: ' active ', client_name: 'Zomato', chassis_number: null, wallet: 200 },
    { id: 5, status: 'inactive', chassis_number: 'P6DSVFMSP444' },
    { id: 6, status: 'deleted' },
];

test('older settings retain risk flags and include VIP by default', () => {
    const previous = {excludeStolen: true, excludeCompanyTagged: true, excludeNewAllotments: false};
    assert.deepEqual(readExclusions(previous), {...previous, excludeZomatoVIP: false});
    assert.equal(readExclusions({excludeZomatoVIP:true}).excludeZomatoVIP, true);
});

test('VIP exclusion only removes matching active chassis and can be reversed', () => {
    const ids = enabled => activeMatrixRiders(riders, enabled).map(r => r.id);
    assert.deepEqual(ids(false), [1, 2, 3, 4]);
    assert.deepEqual(ids(true), [3, 4]);
    assert.deepEqual(activeMatrixRiders(riders.slice(0, 2), true), []);
    assert.deepEqual(ids(false), [1, 2, 3, 4]);
});
