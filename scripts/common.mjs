import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { Wallet, ContractFactory, Contract, JsonRpcProvider, NonceManager } from 'ethers';
export const SYSTEM='0x8888888888888888888888888888888888888888';
export const BASE_PROXY='0x476F44b11F5C942c58f4c8E3d0300E5710743585';
export const LASNA_RPC='https://lasna-rpc.rnk.dev/';
export const BASE_RPC='https://sepolia.base.org';
export const readJson=p=>JSON.parse(fs.readFileSync(p,'utf8'));
export function writeJson(p,v){fs.mkdirSync(p.split('/').slice(0,-1).join('/')||'.',{recursive:true});fs.writeFileSync(p,JSON.stringify(v,(_,x)=>typeof x==='bigint'?x.toString():x,2)+'\n');}
export function artifact(name){return readJson(`out/${name}.sol/${name}.json`);}
export function loadWallet(kind='testnet'){
 const path=`wallet/${kind}.json`;
 fs.mkdirSync('wallet',{recursive:true,mode:0o700});
 if(!fs.existsSync(path)){const w=Wallet.createRandom();fs.writeFileSync(path,JSON.stringify({address:w.address,privateKey:w.privateKey}),{mode:0o600,flag:'wx'});}
 fs.chmodSync(path,0o600);
 return new Wallet(readJson(path).privateKey);
}
export function provider(url){const p=new JsonRpcProvider(url);p.pollingInterval=150;return p;}
export function signer(wallet,p){return new NonceManager(wallet.connect(p));}
export function at(name,address,p){return new Contract(address,artifact(name).abi,p);}
export function infer(features){return JSON.parse(execFileSync('python3',['scripts/model.py',...features.map(String)],{encoding:'utf8'}));}
export const modelId=()=>infer([.05,.08,.05]).modelId;
export async function deploy(name,args,s,value=0n){const a=artifact(name);const c=await new ContractFactory(a.abi,a.bytecode.object,s).deploy(...args,{value});await c.waitForDeployment();const r=await c.deploymentTransaction().wait();return {contract:c,address:await c.getAddress(),tx:r.hash};}
export async function send(tx){return (await tx).wait();}
export const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export function record(log){return {chainId:BigInt(log.chainId),contractAddress:log.address,topic0:BigInt(log.topics[0]),topic1:BigInt(log.topics[1]),topic2:BigInt(log.topics[2]),topic3:0n,data:log.data,blockNumber:log.blockNumber,opCode:log.topics.length,blockHash:BigInt(log.blockHash),txHash:BigInt(log.transactionHash),logIndex:log.index};}
