// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

import {AbstractReactive} from "@reactive/src/base/AbstractReactive.sol";
import {ISystemContract} from "@reactive/src/interfaces/ISystemContract.sol";

/// @notice Omni single-environment contract. Only the SYSTEM can deliver logs.
contract RiskGuardReactive is AbstractReactive {
    uint256 public constant TOPIC = uint256(keccak256("RiskObserved(uint256,bytes32,uint16,uint64,uint64,bytes32)"));
    address public immutable owner;
    uint256 public immutable originChain;
    address public immutable origin;
    uint256 public immutable destinationChain;
    bytes32 public immutable modelId;
    uint16 public immutable pauseThreshold;
    uint16 public immutable resumeThreshold;
    address public recipient;
    uint256 public lastSequence;
    uint256 public decisions;
    event Decision(uint256 indexed sequence, uint16 riskBps, bool pause, bytes32 inputHash);
    event RecipientSet(address recipient);
    error Unauthorized();
    error InvalidConfiguration();

    constructor(uint256 originChain_, address origin_, uint256 destinationChain_, bytes32 modelId_, uint16 pause_, uint16 resume_) payable {
        if (originChain_ == 0 || origin_ == address(0) || destinationChain_ == 0 || modelId_ == bytes32(0)
            || pause_ > 10000 || resume_ >= pause_) revert InvalidConfiguration();
        owner = msg.sender;
        originChain = originChain_;
        origin = origin_;
        destinationChain = destinationChain_;
        modelId = modelId_;
        pauseThreshold = pause_;
        resumeThreshold = resume_;
        SYSTEM.subscribe(originChain_, origin_, TOPIC, REACTIVE_IGNORE, uint256(modelId_), REACTIVE_IGNORE);
    }

    function setRecipient(address recipient_) external {
        if (msg.sender != owner) revert Unauthorized();
        if (recipient != address(0) || recipient_ == address(0)) revert InvalidConfiguration();
        recipient = recipient_;
        emit RecipientSet(recipient_);
    }

    function react(LogRecord memory log_) external onlySystem {
        if (recipient == address(0) || log_.chainId != originChain || log_.contractAddress != origin
            || log_.topic0 != TOPIC || log_.opCode != 3 || bytes32(log_.topic2) != modelId
            || log_.topic1 <= lastSequence || log_.data.length != 128) return;
        (uint16 risk, uint64 observedAt, uint64 validUntil, bytes32 inputHash) = abi.decode(log_.data, (uint16,uint64,uint64,bytes32));
        if (risk > 10000 || observedAt > block.timestamp || validUntil < block.timestamp
            || validUntil <= observedAt || validUntil > observedAt + 900 || inputHash == bytes32(0)) return;
        lastSequence = log_.topic1;
        // In the middle band retain the current destination state (hysteresis).
        if (risk < pauseThreshold && risk > resumeThreshold) return;
        bool pause = risk >= pauseThreshold;
        ++decisions;
        emit Decision(log_.topic1, risk, pause, inputHash);
        SYSTEM.requestCallbackV_1_0(ISystemContract.CallbackConfiguration_V_1_0({
            chainId: destinationChain,
            recipient: recipient,
            gasLimit: 1000000,
            payload: abi.encodeWithSignature("applyRisk(address,uint256,bool,uint16,uint64,bytes32)", address(0), log_.topic1, pause, risk, validUntil, inputHash)
        }));
    }
}
