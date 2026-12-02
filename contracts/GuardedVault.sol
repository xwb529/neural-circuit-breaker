// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

import {AbstractCallback} from "@reactive/src/base/AbstractCallback.sol";
import {IPayable} from "@reactive/src/interfaces/IPayable.sol";

/// @notice A simulation vault: no deposits, tokens, approvals, or financial operations.
contract GuardedVault is AbstractCallback {
    bool public paused;
    uint256 public lastSequence;
    uint16 public lastRiskBps;
    uint256 public acceptedCallbacks;
    bytes32 public lastInputHash;
    event ProtectionUpdated(uint256 indexed sequence, bool paused, uint16 riskBps, bytes32 inputHash);
    error InvalidAssessment();

    constructor(IPayable proxy_, address reactive_) payable AbstractCallback(proxy_, reactive_) {}

    function applyRisk(address reactive_, uint256 sequence_, bool pause_, uint16 risk_, uint64 validUntil_, bytes32 inputHash_)
        external onlyServiceProvider onlyCallbackSender(reactive_)
    {
        // Idempotent under replay and resilient to out-of-order delivery.
        if (sequence_ <= lastSequence) return;
        if (validUntil_ < block.timestamp || risk_ > 10000 || inputHash_ == bytes32(0)) revert InvalidAssessment();
        lastSequence = sequence_;
        paused = pause_;
        lastRiskBps = risk_;
        lastInputHash = inputHash_;
        ++acceptedCallbacks;
        emit ProtectionUpdated(sequence_, pause_, risk_, inputHash_);
    }

    function simulateOperation() external view returns (bool) {
        require(!paused, "risk protection active");
        return true;
    }
}
