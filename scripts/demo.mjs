import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawn} from 'node:child_process';
import net from 'node:net';
import {parseEther} from 'ethers';
import {SYSTEM,artifact,at,deploy,infer,loadWallet,provider,record,send,signer,sleep,writeJson} from './common.mjs';

const children=[];
const providers=[];
async function listening(port){return new Promise(resolve=>{
 const socket=net.createConnection({host:'127.0.0.1',port});
 const done=value=>{socket.destroy();resolve(value);};
 socket.once('connect',()=>done(true));socket.once('error',()=>done(false));socket.setTimeout(300,()=>done(false));
});}
const report={mode:'LOCAL ANVIL SIMULATION — NOT LASNA OR PUBLIC TESTNET',startedAt:new Date().toISOString(),chains:{origin:84532,reactive:5318007,destination:1301},contracts:{},transactions:[],scenarios:[],limitations:['Three local Anvil nodes use testnet chain IDs for ABI/config parity; they are NOT those public testnets.','MockSystem plus this script stand in for Reactive monitoring, validator delivery, and destination callback proxy.','No fee accounting, validator consensus, confirmations, retries, reorgs, or production relayer guarantees are simulated.','Input features and training labels are synthetic; this does not validate a market risk model.']};
async function start(port,chain){
 if(await listening(port))throw Error(`Port ${port} already in use; choose DEMO_PORTS. Refusing to modify another node.`);
 const log=fs.openSync(`deployments/anvil-${port}.log`,'w',0o600);
 const c=spawn('.foundry/bin/anvil',['--host','127.0.0.1','--port',String(port),'--chain-id',String(chain),'--silent'],{stdio:['ignore',log,log]});children.push(c);
 let spawnError;c.once('error',error=>{spawnError=error;});
 let ready=false;
 for(let i=0;i<60;i++){if(spawnError)throw spawnError;if(c.exitCode!==null)throw Error(`Anvil failed on port ${port}; refusing existing RPC`);if(await listening(port)){ready=true;break;}await sleep(100);}
 if(!ready)throw Error('Anvil startup timeout');
 const p=provider(`http://127.0.0.1:${port}`);providers.push(p);
 assert.equal(Number((await p.getNetwork()).chainId),chain);
 return p;
}
async function tx(label,promise){const r=await send(promise);assert.equal(r.status,1);report.transactions.push({label,hash:r.hash,block:r.blockNumber});return r;}
try{
 fs.mkdirSync('deployments',{recursive:true});
 const ports=(process.env.DEMO_PORTS||'18545,18546,18547').split(',').map(Number);
 assert.equal(ports.length,3);
 report.rpcEndpoints=ports.map(p=>`http://127.0.0.1:${p}`);
 const ps=[];for(let i=0;i<3;i++)ps.push(await start(ports[i],[84532,5318007,1301][i]));
 const wallets=['local-origin','local-reactive','local-destination'].map(loadWallet);
 report.wallets=wallets.map(w=>w.address);
 const ss=[];for(let i=0;i<ps.length;i++){await ps[i].send('anvil_setBalance',[wallets[i].address,'0x3635c9adc5dea00000']);ss.push(signer(wallets[i],ps[i]));}
 const runtime=artifact('MockSystem').deployedBytecode.object;
 // Etch the test harness at the actual Omni SYSTEM address, only on local nodes.
 await ps[1].send('anvil_setCode',[SYSTEM,runtime]);await ps[2].send('anvil_setCode',[SYSTEM,runtime]);
 const system=at('MockSystem',SYSTEM,ss[1]);const proxy=at('MockSystem',SYSTEM,ss[2]);
 const low=infer([.05,.08,.05]);assert.ok(low.riskBps<3500);
 const origin=await deploy('RiskSignal',[wallets[0].address,low.modelId],ss[0]);
 const reactive=await deploy('RiskGuardReactive',[84532,origin.address,1301,low.modelId,7000,3500],ss[1],parseEther('1'));
 const vault=await deploy('GuardedVault',[SYSTEM,reactive.address],ss[2],parseEther('1'));
 report.contracts={origin:{...origin,contract:undefined},reactive:{...reactive,contract:undefined},vault:{...vault,contract:undefined},localMockSystem:SYSTEM};
 await tx('configure-recipient',reactive.contract.setRecipient(vault.address));
 console.log('LOCAL ONLY: three Anvil nodes. Network monitoring and callback transport are mocked.');
 console.log('AI model SHA-256:',low.modelId);console.log('Contracts:',origin.address,reactive.address,vault.address);
 let previousQueue=0n;
 async function scenario(name,features,expectedPaused,expectCallback){
  const started=Date.now();const ai=infer(features);const block=await ps[0].getBlock('latest');const now=block.timestamp;
  const sourceReceipt=await tx(`${name}:origin`,origin.contract.publish(ai.riskBps,now,now+600,ai.inputHash));
  const log=sourceReceipt.logs.find(l=>l.address.toLowerCase()===origin.address.toLowerCase());assert.ok(log);
  const rec=record({...log,chainId:84532});
  const reactiveReceipt=await tx(`${name}:react`,system.deliver(reactive.address,rec));
  const queued=reactiveReceipt.logs.filter(l=>l.address.toLowerCase()===SYSTEM.toLowerCase()).map(l=>{try{return system.interface.parseLog(l);}catch{return null;}}).filter(l=>l?.name==='CallbackQueued');
  let callbackHash=null;
  if(expectCallback){
   assert.equal(queued.length,1);const event=queued[0];assert.equal(event.args.chainId,1301n);assert.equal(event.args.recipient,vault.address);assert.equal(event.args.gasLimit,1000000n);
   // Relay exactly the on-chain request; destination mock records an authenticated sender.
   if(await proxy.subscriptions(reactive.address).then(x=>x.origin==='0x0000000000000000000000000000000000000000')){
    await ps[2].send('anvil_impersonateAccount',[reactive.address]);await ps[2].send('anvil_setBalance',[reactive.address,'0xde0b6b3a7640000']);
    const rs=await ps[2].getSigner(reactive.address);
    await tx(`${name}:local-proxy-register`,at('MockSystem',SYSTEM,rs).subscribe(84532,origin.address,await reactive.contract.TOPIC(),0,BigInt(ai.modelId),0));
    await ps[2].send('anvil_stopImpersonatingAccount',[reactive.address]);
   }
   await ps[2].send('anvil_impersonateAccount',[reactive.address]);const relaySigner=await ps[2].getSigner(reactive.address);
   await tx(`${name}:local-relay-queue`,at('MockSystem',SYSTEM,relaySigner).requestCallbackV_1_0([event.args.chainId,event.args.recipient,event.args.gasLimit,event.args.payload]));
   await ps[2].send('anvil_stopImpersonatingAccount',[reactive.address]);
   const id=await proxy.count();callbackHash=(await tx(`${name}:callback`,proxy.forward(id))).hash;
   const before=await vault.contract.acceptedCallbacks();
   await tx(`${name}:replay-callback`,proxy.forward(id));assert.equal(await vault.contract.acceptedCallbacks(),before,'destination must ignore replay');
  }else assert.equal(queued.length,0);
  assert.equal(await vault.contract.paused(),expectedPaused);
  const beforeCount=await system.count();await tx(`${name}:replay-origin`,system.deliver(reactive.address,rec));assert.equal(await system.count(),beforeCount,'origin replay must not emit callback');
  const result={name,features,riskBps:ai.riskBps,inputHash:ai.inputHash,paused:await vault.contract.paused(),lastSequence:(await vault.contract.lastSequence()).toString(),sourceTx:sourceReceipt.hash,reactiveTx:reactiveReceipt.hash,callbackTx:callbackHash,elapsedMs:Date.now()-started,callbackRequested:expectCallback};
  report.scenarios.push(result);console.log(JSON.stringify(result));previousQueue=await system.count();
 }
 assert.equal(await vault.contract.simulateOperation(),true);
 await scenario('calm',[.05,.08,.05],false,true);
 await scenario('shock',[.95,.92,.90],true,true);
 await assert.rejects(vault.contract.simulateOperation());
 await scenario('hysteresis',[.50,.50,.50],true,false);
 await scenario('recovery',[.10,.10,.10],false,true);
 assert.equal(await vault.contract.simulateOperation(),true);
 await assert.rejects(reactive.contract.react({chainId:84532,contractAddress:origin.address,topic0:await reactive.contract.TOPIC(),topic1:99,topic2:BigInt(low.modelId),topic3:0,data:'0x',blockNumber:1,opCode:3,blockHash:0,txHash:0,logIndex:0}));
 await assert.rejects(vault.contract.applyRisk(reactive.address,99,true,9999,9999999999,low.inputHash));
 report.checks={sourceReplayIgnored:true,callbackReplayIgnored:true,forgedReactRejected:true,directCallbackRejected:true,pausedOperationRejected:true,recoveryOperationAllowed:true,hysteresisRetainsPause:true};
 assert.equal(await vault.contract.acceptedCallbacks(),3n);assert.equal(previousQueue,3n);
 report.final={paused:await vault.contract.paused(),acceptedCallbacks:(await vault.contract.acceptedCallbacks()).toString(),decisions:(await reactive.contract.decisions()).toString()};
 report.success=true;report.finishedAt=new Date().toISOString();writeJson('deployments/local-demo.json',report);console.log('PASS — local event → react → callback, high-risk pause, middle-band hold, recovery; evidence: deployments/local-demo.json');
 if(process.env.DEMO_KEEP_ALIVE==='1'){
  console.log('Local nodes remain available for inspection. Run npm run inspect in another terminal. Ctrl-C stops them.');
  await new Promise(resolve=>{process.once('SIGINT',resolve);process.once('SIGTERM',resolve);});
 }
}catch(e){report.success=false;report.error=e.message;writeJson('deployments/local-demo.json',report);console.error('DEMO FAILED:',e.message);process.exitCode=1;}
finally{for(const p of providers)p.destroy();for(const c of children)c.kill('SIGTERM');}
