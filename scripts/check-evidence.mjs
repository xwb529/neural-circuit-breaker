import assert from 'node:assert/strict';
import {readJson} from './common.mjs';
const j=readJson('deployments/local-demo.json');
assert.equal(j.mode,'LOCAL ANVIL SIMULATION — NOT LASNA OR PUBLIC TESTNET');
assert.equal(j.success,true);assert.equal(j.scenarios.length,4);
assert.deepEqual(j.scenarios.map(s=>s.paused),[false,true,true,false]);
assert.deepEqual(j.scenarios.map(s=>s.callbackRequested),[true,true,false,true]);
for(const s of j.scenarios){assert.match(s.sourceTx,/^0x[0-9a-f]{64}$/);assert.match(s.reactiveTx,/^0x[0-9a-f]{64}$/);if(s.callbackRequested)assert.match(s.callbackTx,/^0x[0-9a-f]{64}$/);}
for(const v of Object.values(j.checks))assert.equal(v,true);
assert.equal(j.final.acceptedCallbacks,'3');assert.equal(j.final.paused,false);
console.log('PASS: saved local evidence schema, all four scenarios, callback hashes, security checks and final state.');
