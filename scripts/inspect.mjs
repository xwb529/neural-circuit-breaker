import assert from 'node:assert/strict';
import {readJson,provider,at} from './common.mjs';
const j=readJson('deployments/local-demo.json');
assert.equal(j.mode,'LOCAL ANVIL SIMULATION — NOT LASNA OR PUBLIC TESTNET');
const ps=j.rpcEndpoints.map(provider);
try{
 const [origin,reactive,vault]=[at('RiskSignal',j.contracts.origin.address,ps[0]),at('RiskGuardReactive',j.contracts.reactive.address,ps[1]),at('GuardedVault',j.contracts.vault.address,ps[2])];
 const result={mode:j.mode,sourceSequence:(await origin.sequence()).toString(),reactiveLastSequence:(await reactive.lastSequence()).toString(),decisions:(await reactive.decisions()).toString(),paused:await vault.paused(),destinationLastSequence:(await vault.lastSequence()).toString(),riskBps:Number(await vault.lastRiskBps()),acceptedCallbacks:(await vault.acceptedCallbacks()).toString(),operationAllowed:await vault.simulateOperation()};
 for(const [i,s] of j.scenarios.entries()){
  const r=await ps[0].getTransactionReceipt(s.sourceTx);assert.ok(r?.status===1,`missing source ${i}`);
  const a=await ps[1].getTransactionReceipt(s.reactiveTx);assert.ok(a?.status===1,`missing reactive ${i}`);
  if(s.callbackTx){const c=await ps[2].getTransactionReceipt(s.callbackTx);assert.ok(c?.status===1,`missing callback ${i}`);}
 }
 result.allSavedReceiptsVerified=true;console.log(JSON.stringify(result,null,2));
}catch(e){console.error('Inspection failed:',e.shortMessage||e.message,'Start npm run demo:live before inspection.');process.exitCode=1;}
finally{for(const p of ps)p.destroy();}
