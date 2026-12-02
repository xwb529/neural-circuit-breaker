// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;
import {RiskSignal} from "../contracts/RiskSignal.sol";
import {RiskGuardReactive} from "../contracts/RiskGuardReactive.sol";
import {GuardedVault} from "../contracts/GuardedVault.sol";
import {MockSystem} from "../contracts/mocks/MockSystem.sol";
import {IReactive} from "@reactive/src/interfaces/IReactive.sol";
import {IPayable} from "@reactive/src/interfaces/IPayable.sol";

interface Vm {
 function etch(address,bytes calldata) external;
 function prank(address) external;
 function warp(uint256) external;
 function expectRevert() external;
 function expectRevert(bytes4) external;
 function deal(address,uint256) external;
}
contract RiskGuardTest {
 Vm constant vm=Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
 address constant SYSTEM=0x8888888888888888888888888888888888888888;
 bytes32 constant MODEL=keccak256("test-model");
 bytes32 constant INPUT=keccak256("test-input");
 RiskSignal source;
 RiskGuardReactive reactive;
 GuardedVault vault;
 MockSystem system;
 function setUp() public {
  vm.warp(1000);
  MockSystem implementation=new MockSystem();vm.etch(SYSTEM,address(implementation).code);system=MockSystem(SYSTEM);
  source=new RiskSignal(address(this),MODEL);
  reactive=new RiskGuardReactive(84532,address(source),84532,MODEL,7000,3500);
  vault=new GuardedVault(IPayable(payable(SYSTEM)),address(reactive));reactive.setRecipient(address(vault));
 }
 function log_(uint256 seq,uint16 risk) internal view returns(IReactive.LogRecord memory l){
  l.chainId=84532;l.contractAddress=address(source);l.topic0=reactive.TOPIC();l.topic1=seq;l.topic2=uint256(MODEL);l.opCode=3;
  l.data=abi.encode(risk,uint64(1000),uint64(1600),INPUT);
 }
 function testPauseHoldRecover() public {
  system.deliver(address(reactive),log_(1,9500));system.forward(1);require(vault.paused());
  vm.expectRevert();vault.simulateOperation();
  system.deliver(address(reactive),log_(2,5000));require(system.count()==1);require(vault.paused());
  system.deliver(address(reactive),log_(3,100));system.forward(2);require(!vault.paused());require(vault.simulateOperation());
 }
 function testSystemOnly() public {IReactive.LogRecord memory l=log_(1,9500);vm.expectRevert();reactive.react(l);}
 function testCallbackProxyOnly() public {vm.expectRevert();vault.applyRisk(address(reactive),1,true,9500,1600,INPUT);}
 function testCallbackSenderOnly() public {vm.prank(SYSTEM);vm.expectRevert();vault.applyRisk(address(99),1,true,9500,1600,INPUT);}
 function testPublisherOnly() public {vm.prank(address(99));vm.expectRevert(RiskSignal.Unauthorized.selector);source.publish(9000,1000,1600,INPUT);}
 function testModelMismatchIgnored() public {IReactive.LogRecord memory l=log_(1,9500);l.topic2=42;vm.prank(SYSTEM);reactive.react(l);require(reactive.decisions()==0);}
 function testWrongOriginIgnored() public {IReactive.LogRecord memory l=log_(1,9500);l.contractAddress=address(99);vm.prank(SYSTEM);reactive.react(l);require(reactive.decisions()==0);}
 function testWrongChainIgnored() public {IReactive.LogRecord memory l=log_(1,9500);l.chainId=1;vm.prank(SYSTEM);reactive.react(l);require(reactive.decisions()==0);}
 function testMalformedLogIgnored() public {IReactive.LogRecord memory l=log_(1,9500);l.data=hex"1234";system.deliver(address(reactive),l);require(reactive.decisions()==0);}
 function testTopicCountIgnored() public {IReactive.LogRecord memory l=log_(1,9500);l.opCode=2;system.deliver(address(reactive),l);require(reactive.decisions()==0);}
 function testExpiredIgnored() public {vm.warp(1601);system.deliver(address(reactive),log_(1,9500));require(reactive.lastSequence()==0);}
 function testFutureIgnored() public {vm.warp(999);system.deliver(address(reactive),log_(1,9500));require(reactive.lastSequence()==0);}
 function testReplayBothLayers() public {system.deliver(address(reactive),log_(1,9500));system.deliver(address(reactive),log_(1,9500));require(system.count()==1);system.forward(1);system.forward(1);require(vault.acceptedCallbacks()==1);}
 function testOutOfOrderCallbackCannotResume() public {system.deliver(address(reactive),log_(1,100));system.deliver(address(reactive),log_(2,9500));system.forward(2);system.forward(1);require(vault.paused());require(vault.lastSequence()==2);}
 function testCallbackExpires() public {system.deliver(address(reactive),log_(1,9500));vm.warp(1601);vm.expectRevert(GuardedVault.InvalidAssessment.selector);system.forward(1);}
 function testRecipientOwnerAndOneTime() public {vm.expectRevert();reactive.setRecipient(address(123));vm.prank(address(99));vm.expectRevert(RiskGuardReactive.Unauthorized.selector);reactive.setRecipient(address(123));}
 function testPublisherRejectsExpiredOrLongSignal() public {vm.expectRevert();source.publish(9999,1000,999,INPUT);vm.expectRevert();source.publish(9999,1000,1901,INPUT);}
 function testFuzzThresholds(uint16 risk) public {risk=uint16(uint256(risk)%10001);system.deliver(address(reactive),log_(1,risk));if(risk>=7000){require(system.count()==1);system.forward(1);require(vault.paused());}else if(risk<=3500){require(system.count()==1);system.forward(1);require(!vault.paused());}else{require(system.count()==0);}}
}
