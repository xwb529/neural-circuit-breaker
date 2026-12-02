import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parseEther,Interface} from 'ethers';
import {SYSTEM,BASE_PROXY,LASNA_RPC,BASE_RPC,at,deploy,infer,loadWallet,modelId,provider,send,signer,sleep,writeJson,readJson} from './common.mjs';

// Fixed testnet endpoints and chain IDs. No mainnet command or configurable chain override.
const action=process.argv[2];
const ps=[provider(BASE_RPC),provider(LASNA_RPC)];
let report;
try{
 const wallet=loadWallet('testnet');
 assert.equal(Number((await ps[0].getNetwork()).chainId),84532,'Base Sepolia required');
 assert.equal(Number((await ps[1].getNetwork()).chainId),5318007,'Lasna required');
 const ss=ps.map(p=>signer(wallet,p));
 if(action==='deploy'){
  // Stop before any broadcast if funding cannot cover the constructor reserves.
  const baseBalance=await ps[0].getBalance(wallet.address);const lasnaBalance=await ps[1].getBalance(wallet.address);
  if(baseBalance<parseEther('0.002')||lasnaBalance<parseEther('3')){
   report={checkedAt:new Date().toISOString(),network:'PUBLIC TESTNET',status:'BLOCKED_UNFUNDED',wallet:wallet.address,baseSepoliaWei:baseBalance.toString(),lasnaWei:lasnaBalance.toString(),broadcastTransactions:[],reason:'Need at least 0.002 Base Sepolia test ETH and 3 lREACT. No deployment broadcast. Obtain only free test tokens; never buy or send real assets.'};
   writeJson('deployments/testnet-attempt.json',report);throw Error(report.reason);
  }
  assert.notEqual(await ps[1].getCode(SYSTEM),'0x','missing Lasna SYSTEM');
  assert.notEqual(await ps[0].getCode(BASE_PROXY),'0x','missing Base Sepolia callback proxy');
  report={startedAt:new Date().toISOString(),network:'PUBLIC TESTNET',wallet:wallet.address,originChain:84532,reactiveChain:5318007,destinationChain:84532,modelId:modelId(),status:'PARTIAL',contracts:{},transactions:[]};
  const save=()=>writeJson('deployments/testnet.json',report);
  const origin=await deploy('RiskSignal',[wallet.address,report.modelId],ss[0]);report.contracts.origin=origin.address;report.transactions.push({label:'deploy-source',chainId:84532,hash:origin.tx});save();
  const reactive=await deploy('RiskGuardReactive',[84532,origin.address,84532,report.modelId,7000,3500],ss[1],parseEther('2'));report.contracts.reactive=reactive.address;report.transactions.push({label:'deploy-reactive',chainId:5318007,hash:reactive.tx});save();
  const vault=await deploy('GuardedVault',[BASE_PROXY,reactive.address],ss[0],parseEther('0.001'));report.contracts.vault=vault.address;report.transactions.push({label:'deploy-callback',chainId:84532,hash:vault.tx});save();
  const r=await send(reactive.contract.setRecipient(vault.address));report.transactions.push({label:'configure-recipient',chainId:5318007,hash:r.hash});report.status='DEPLOYED';save();
  console.log('Public testnet deployment saved to deployments/testnet.json. Run npm run demo:testnet.');
 }else if(action==='demo'){
  report=readJson('deployments/testnet.json');assert.equal(report.status,'DEPLOYED');assert.equal(report.wallet,wallet.address);assert.equal(report.modelId,modelId(),'weights changed: redeploy to pin new model');
  const origin=at('RiskSignal',report.contracts.origin,ss[0]);const reactive=at('RiskGuardReactive',report.contracts.reactive,ps[1]);const vault=at('GuardedVault',report.contracts.vault,ps[0]);
  const evidence={mode:'PUBLIC TESTNET — no mock or manual relay',startedAt:new Date().toISOString(),scenarios:[]};
  const sourceFrom=await ps[0].getBlockNumber();
  for(const [name,features,expected] of [['shock',[.95,.92,.90],true],['recovery',[.10,.10,.10],false]]){
   const ai=infer(features);const now=(await ps[0].getBlock('latest')).timestamp;const reactiveFrom=await ps[1].getBlockNumber();const started=Date.now();
   const r=await send(origin.publish(ai.riskBps,now,now+900,ai.inputHash));const event=r.logs.map(l=>{try{return origin.interface.parseLog(l);}catch{return null;}}).find(l=>l?.name==='RiskObserved');assert.ok(event);
   const seq=event.args.sequence;let ok=false;
   for(let i=0;i<120;i++){if(await vault.lastSequence()>=seq){ok=true;break;}await sleep(2000);}
   if(!ok)throw Error(`Callback timeout for ${name}, source ${r.hash}. Check Lasna subscriptions, fees/debt, and proxy funding; no manual delivery performed.`);
   assert.equal(await vault.paused(),expected);assert.equal(await vault.lastSequence(),seq);
   const decisions=await reactive.queryFilter(reactive.filters.Decision(seq),reactiveFrom,'latest');assert.ok(decisions.length);
   const updates=await vault.queryFilter(vault.filters.ProtectionUpdated(seq),sourceFrom,'latest');assert.ok(updates.length);
   const entry={name,riskBps:ai.riskBps,sequence:seq.toString(),sourceTx:r.hash,reactiveTx:decisions[0].transactionHash,callbackTx:updates[0].transactionHash,paused:expected,observedEndToEndMs:Date.now()-started};
   evidence.scenarios.push(entry);writeJson('deployments/testnet-demo.json',evidence);console.log(entry);
  }
  evidence.success=true;writeJson('deployments/testnet-demo.json',evidence);
 }else throw Error('Usage: node scripts/testnet.mjs deploy|demo');
}catch(e){console.error('TESTNET:',e.message);process.exitCode=1;}
finally{for(const p of ps)p.destroy();}
