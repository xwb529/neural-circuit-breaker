import {loadWallet,writeJson} from './common.mjs';
const wallet=loadWallet();
const report={checkedAt:new Date().toISOString(),mode:'TESTNET PREFLIGHT — no private key or raw signed transaction in report',wallet:wallet.address,checks:[],faucet:{ethereumSepolia:'0x9b9BB25f1A81078C544C829c5EB7822d747Cf434',baseSepolia:'0x2afaFD298b23b62760711756088F75B7409f5967',requires:'Sepolia test ETH; request(address) is payable. No real assets or paid faucet permitted.'}};
async function rpc(url,method,params=[]){const r=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error(`HTTP ${r.status}`);const j=await r.json();if(j.error)throw Error(j.error.message);return j.result;}
for(const [name,url,expected] of [['Lasna','https://lasna-rpc.rnk.dev/',5318007],['Base Sepolia','https://sepolia.base.org',84532],['Ethereum Sepolia','https://ethereum-sepolia-rpc.publicnode.com',11155111]]){
 try{const chain=Number(BigInt(await rpc(url,'eth_chainId')));if(chain!==expected)throw Error('chain mismatch');const balance=BigInt(await rpc(url,'eth_getBalance',[wallet.address,'latest']));let systemCode=null;if(name==='Lasna')systemCode=(await rpc(url,'eth_getCode',['0x8888888888888888888888888888888888888888','latest'])).length;report.checks.push({name,url,chainId:chain,balanceWei:balance.toString(),systemCodeHexLength:systemCode});}
 catch(e){report.checks.push({name,url,error:e.message});}
}
// Only inspect a free faucet page; never automate login, CAPTCHA, account creation or payment.
for(const url of ['https://faucet.reactive.network/','https://docs.base.org/base-chain/tools/network-faucets']){
 try{const r=await fetch(url,{signal:AbortSignal.timeout(15000)});report.checks.push({url,status:r.status,finalUrl:r.url,note:'Read-only access; not a claim of receiving tokens.'});}catch(e){report.checks.push({url,error:e.message});}
}
report.deployment='Not attempted: requires funded wallet and reachable verified testnet RPC. See checks.';
writeJson('deployments/testnet-preflight.json',report);console.log(JSON.stringify(report,null,2));
