// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;

/// @notice Trusted model publisher; records AI assessments, never holds user assets.
contract RiskSignal {
    address public immutable publisher;
    bytes32 public immutable modelId;
    uint256 public sequence;
    error Unauthorized();
    error InvalidSignal();
    event RiskObserved(uint256 indexed sequence, bytes32 indexed modelId, uint16 riskBps, uint64 observedAt, uint64 validUntil, bytes32 inputHash);

    constructor(address publisher_, bytes32 modelId_) {
        require(publisher_ != address(0) && modelId_ != bytes32(0), "configuration");
        publisher = publisher_;
        modelId = modelId_;
    }

    function publish(uint16 riskBps, uint64 observedAt, uint64 validUntil, bytes32 inputHash) external {
        if (msg.sender != publisher) revert Unauthorized();
        if (riskBps > 10000 || observedAt > block.timestamp || block.timestamp - observedAt > 300
            || validUntil <= block.timestamp || validUntil > observedAt + 900 || inputHash == bytes32(0)) revert InvalidSignal();
        emit RiskObserved(++sequence, modelId, riskBps, observedAt, validUntil, inputHash);
    }
}
