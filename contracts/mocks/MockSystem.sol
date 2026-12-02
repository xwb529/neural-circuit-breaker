// SPDX-License-Identifier: MIT
pragma solidity 0.8.29;
import {IReactive} from "@reactive/src/interfaces/IReactive.sol";
import {ISystemContract} from "@reactive/src/interfaces/ISystemContract.sol";

/// @notice LOCAL ONLY. Explicit stand-in for subscription delivery and callback proxy.
/// @dev No validator consensus, monitoring service, fee model or billing emulation.
contract MockSystem {
    struct Subscription { uint256 chain; address origin; uint256 topic; uint256 model; }
    mapping(address => Subscription) public subscriptions;
    mapping(uint256 => address) public queuedBy;
    mapping(uint256 => ISystemContract.CallbackConfiguration_V_1_0) private queue;
    uint256 public count;
    event CallbackQueued(uint256 indexed id, address indexed reactive, uint256 chainId, address recipient, uint64 gasLimit, bytes payload);
    event CallbackDelivered(uint256 indexed id, address recipient);

    function subscribe(uint256 chain_, address origin_, uint256 topic_, uint256, uint256 model_, uint256) external {
        subscriptions[msg.sender] = Subscription(chain_, origin_, topic_, model_);
    }
    function requestCallbackV_1_0(ISystemContract.CallbackConfiguration_V_1_0 memory config_) external {
        require(subscriptions[msg.sender].origin != address(0), "not subscribed");
        uint256 id = ++count;
        queuedBy[id] = msg.sender;
        queue[id] = config_;
        emit CallbackQueued(id, msg.sender, config_.chainId, config_.recipient, config_.gasLimit, config_.payload);
    }
    function deliver(address reactive_, IReactive.LogRecord memory log_) external {
        Subscription memory s = subscriptions[reactive_];
        require(s.origin != address(0) && s.chain == log_.chainId && s.origin == log_.contractAddress
            && s.topic == log_.topic0 && s.model == log_.topic2, "subscription mismatch");
        IReactive(payable(reactive_)).react(log_);
    }
    function forward(uint256 id) external {
        ISystemContract.CallbackConfiguration_V_1_0 memory config = queue[id];
        require(config.recipient != address(0), "unknown request");
        bytes memory payload = config.payload;
        address reactive = queuedBy[id];
        // ABI calldata starts with 4-byte selector then 32-byte address argument.
        assembly { mstore(add(payload, 36), reactive) }
        (bool ok, bytes memory reason) = config.recipient.call{gas: config.gasLimit}(payload);
        if (!ok) assembly { revert(add(reason,32), mload(reason)) }
        emit CallbackDelivered(id, config.recipient);
    }
}
