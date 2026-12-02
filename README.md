# Neural Circuit Breaker

**赛道：Reactive Meets AI。** 一句话：运行时神经网络为风险打分，Reactive Omni 自动把源链风险事件变成目标链模拟金库的暂停或恢复。

**当前交付：公共测试网已部署并演示通过。** RiskSignal（Base Sepolia）`0x139821e60fE32B4cAB7bD0E18E7dC8F992863190`、RiskGuardReactive（Lasna）`0x06D6cae8fBB482b3A9381620062a3B31227097c2`、GuardedVault（Base Sepolia）`0x69bF0521645Bf03779f07eC97d3ACb8FFB41377F`，详见 `deployments/testnet.json`。演示的真实链上回调已通过：shock 场景 riskBps 9912 → paused true，recovery 场景 riskBps 112 → paused false；forge test 18 项全过；演示视频 2 分 25 秒已录（见 `demo/reactive-demo.mp4`）。本地 Anvil 演示仍可复现，下方本地示例地址与交易均明确为 **LOCAL ANVIL**。

## 30 秒重跑本地演示

环境：Linux x86_64、Node.js 20+、npm、Python 3.10+、curl。本机已安装项目局部 Foundry v1.9.0，使用 Solidity **0.8.29**。不需要外部 AI API 或 API key。

```bash
cd ~/projects/reactive-buildathon
# 首次在新环境运行；已有依赖可跳过（需要联网下载开发工具和依赖）
bash scripts/setup.sh

npm run build
npm test
npm run demo
npm run check:evidence
```

`npm run demo` 自动启动 **三个仅监听 127.0.0.1 的 Anvil 节点**，端口 18545/18546/18547；逐场景执行并断言结果，最后退出并停止节点。每次使用已在本机生成的钱包重新部署，不使用公网余额。可用 `DEMO_PORTS=19545,19546,19547 npm run demo` 更换端口。若当前受限沙箱禁止本机端口，需要允许本地监听后运行。

若希望亲自查询运行中的合约与交易：

```bash
# 终端 A：演示通过后保留三个本地节点；Ctrl-C 退出并清理
npm run demo:live
# 终端 B：从独立进程查询实际合约状态，并核对每笔保存的交易收据
npm run inspect
```

成功输出：`PASS — local event → react → callback`。结果保存在 `deployments/local-demo.json`；`npm run inspect` 的本次验证结果另保存为 `deployments/inspection.txt`。普通 demo 退出后节点历史不保留；JSON 是当次实际执行的记录。要查 RPC 需使用 `demo:live`。

## 架构与 AI 的实际作用

```mermaid
flowchart LR
    A[本地 3→6→1 神经网络推理] -->|分数、输入哈希、模型哈希| B[源链 RiskSignal]
    B -->|RiskObserved 事件| C[Lasna RiskGuardReactive]
    C -->|SYSTEM.requestCallbackV_1_0| D[目标链 Callback Proxy]
    D -->|双重鉴权| E[GuardedVault 暂停/恢复]
```

公网预期：**Base Sepolia 84532 → Reactive Lasna 5318007 → Base Sepolia 84532**。本地演示在三个隔离节点模拟 **84532 → 5318007 → 1301**；这些 chain ID 只是配置，三个节点全部是本机 Anvil，绝不是公网。目标配置不同用于展示回调的目标链路由；核心合约相同。

- `scripts/model.py` 用 1,200 组合成样本、固定随机种子和 120 轮 SGD 训练 **3→6→1 tanh/sigmoid 神经网络**。输入为归一化回撤、波动、流出强度。没有把 `if` 阈值伪装成模型。
- 每次演示发布前都实际加载 `model/weights.json` 推理，再由授权发布者把 `riskBps`、输入 SHA-256、模型文件 SHA-256、采样时间和有效期写入源链事件。使用已保存权重运行，无需重新训练。`npm run train` 可重训；权重变化需重新部署以固定新的 model ID。
- `RiskSignal` 只允许授权模型发布者写入，限制分数、时间和有效期。模型跑在链外，**不是链上模型推理，也没有 zkML 或去中心化预言机保证**。
- `RiskGuardReactive` 单次部署，构造器订阅指定源链、源合约、事件与模型；`onlySystem` 验证调用方，检查来源、topic 数量、TTL、单调序号与模型哈希。分数 ≥7,000 请求暂停；≤3,500 请求恢复；中间区间保持原状态，避免抖动。回调带原始证据哈希。
- `GuardedVault` 使用官方 `AbstractCallback`，同时检查 callback proxy 与注入的 Reactive sender；序号保证幂等和乱序保护。暂停时 `simulateOperation()` 失败，恢复后成功。**它只模拟操作，不接收用户存款、不转账、不交易、不持有真实资金。**
- AI 是运行系统里的信号来源，Reactive 承担跨链筛选、有效性判断、去重、阈值决策和回调请求，因此保留 Reactive Meets AI，无需转 Set It and Forget It。

## 已跑通结果

| 场景 | 实际模型分数 / 10,000 | 请求回调 | 目标 paused |
| --- | ---: | --- | --- |
| calm 正常 | 78 | 是，恢复/维持正常 | false |
| shock 冲击 | 9,912 | 是，暂停 | true |
| hysteresis 中间区间 | 5,034 | 否 | true |
| recovery 恢复 | 112 | 是，恢复 | false |

18 个 Foundry 测试全部通过，其中阈值 fuzz 128 次；涵盖伪造 react、伪造 callback、错误 sender/模型/源链/源合约、畸形日志、过期与未来事件、重放、乱序回调、owner 配置和暂停操作。演示额外验证真实本地交易收据。最终 `sourceSequence=4`、`decisions=3`、`acceptedCallbacks=3`、`paused=false`。

本地 `elapsedMs` 包含本机脚本、推理和多笔模拟转发交易开销，**不是 Reactive 网络时延，也不是性能基准**。

## 合约地址和交易证据

### 公网测试网

| 项目 | 状态 |
| --- | --- |
| Lasna Reactive 合约 | **已部署**：`0x06D6cae8fBB482b3A9381620062a3B31227097c2`（Lasna，chain ID 5318007） |
| Base Sepolia 源合约与 callback | **已部署**：RiskSignal `0x139821e60fE32B4cAB7bD0E18E7dC8F992863190`、GuardedVault `0x69bF0521645Bf03779f07eC97d3ACb8FFB41377F`（Base Sepolia，chain ID 84532） |
| 公网源事件 / Reactive / 回调哈希 | **已有真实交易**：演示 shock 与 recovery 的源事件、Reactive 交易与回调交易见 `deployments/testnet-demo.json` |
| 具体阻塞 | 已解决：2026-11-18 完成公共测试网部署，见下文「公共测试网部署记录」；早期失败记录见 `deployments/testnet-attempt.json` |

### 本地 Anvil（本次实际运行）

以下表由实际 `local-demo.json` 生成；新一轮演示会产生新交易记录，届时以 JSON 为准。

| 本地角色 | Chain ID（本机模拟） | 地址 |
| --- | ---: | --- |
| origin | 84532 | `0x592bD5330eB3368CE4e6971be02B66B46981b425` |
| reactive | 5318007 | `0x09834627aF365f5050F69448A1CbDDfA7939266b` |
| vault | 1301 | `0xb9ef7536A9B133a6B9307107D530286d6Ba205FB` |

高风险冲击 `shock` 的本地完整链路：

- sourceTx: `0x033ec3b1379c4808ee3da08bb3f8a6512dff2e8519d0a6bc4967c3efaf793bed`
- reactiveTx: `0x76df5a90e8eb9c673496663c0dd361b887c05991cc0fea9e5d4aee6bd1a29ffc`
- callbackTx: `0xdc0ef13366098dec841242fedeb045f2816beb84132dc9568c5c805826dd34fe`

四个场景和部署哈希均在 `deployments/local-demo.json`；节点停止后只能查看保存记录，不能用公网浏览器查询。

## Lasna 测试网部署与领币（已完成）

当前经核实参数：Lasna chain ID **5318007**，RPC `https://lasna-rpc.rnk.dev/`，系统合约 `0x8888888888888888888888888888888888888888`。Base Sepolia chain ID **84532**，RPC `https://sepolia.base.org`，callback proxy `0x476F44b11F5C942c58f4c8E3d0300E5710743585`。完整规则、来源、迁移说明和文档差异见 [RESEARCH.md](RESEARCH.md)。

```bash
npm run preflight       # 只读 RPC、余额与免费水龙头说明；钱包不存在才本机生成
npm run deploy:testnet  # 只接受上述两个测试网；余额不足在广播前退出
npm run demo:testnet    # 仅发布事件和等待真实 Reactive callback；不包含 mock/人工转发
```

`wallet/testnet.json` 以 0600 权限本机保存全新私钥，目录 0700；已 `.gitignore`。**不要打印、复制、上传该文件或私钥，不要导入真实资金钱包。** 脚本只打印公钥地址，签名在本机完成。公开版仓库不包含 `wallet/` 目录与任何私钥文件。`deploy:testnet` 要求至少 0.002 Base Sepolia 测试 ETH 和 3 lREACT，给 callback 构造器 0.001 测试 ETH、Reactive 构造器 2 lREACT；预留余额仅用于测试网执行，不是支付要求或真实币报价。

官方 lREACT faucet 合约：

- Base Sepolia：`0x2afaFD298b23b62760711756088F75B7409f5967`。
- Ethereum Sepolia：`0x9b9BB25f1A81078C544C829c5EB7822d747Cf434`。
- 方法为 `request(address)` 附带 **Sepolia 测试 ETH**；1 测试 ETH 换 100 lREACT，每笔不超过 5 测试 ETH。仅在链 ID 已确认的测试网操作；绝不购买测试币或发送真实 ETH。

本次也检查 Base 官方免费水龙头列表，候选需要身份/账号或交互验证，未绕过验证、未修改账号、未付款；没有成功领币。不提供假造 faucet 领币哈希。可以在用户自行获得免费测试币后重跑上述命令；若仍受限，本地演示不受影响。

真实部署脚本按 **源合约 → Reactive → callback → 设置 recipient** 顺序执行，逐步将成功结果保存到 `deployments/testnet.json`，部分失败可查已成功交易。请勿直接重复部署而忽略已有部分状态。`demo:testnet` 发布高风险与恢复事件，各最多等待约四分钟；若超时，明确报错，检查资金、债务、订阅与代理，不会偷偷调用 `react()` 或人工回调。只有真实成功后才生成可提交的完整交易证据 `deployments/testnet-demo.json`。

## 模拟边界、信任与待办

`contracts/mocks/MockSystem.sol` 和 `scripts/demo.mjs` **仅本地**：使用 Anvil `setCode`、模拟账户与 JS relay 代替 Reactive 订阅投递和 callback 传输。它验证真实 Solidity 应用逻辑、ABI 与状态转换，**不验证 Reactive 验证者、网络费用/债务、重组、网络重试和跨链最终性**。公网投递脚本不导入、不部署此 mock。

模型用合成数据训练，不是已校准或经过金融验证的预测器；授权发布者仍是信任点，可以谎报分数与哈希。阈值和模型为部署时固定；发布者密钥被盗、数据源失效、余额耗尽、跨链延迟及过期 callback 都需要生产级治理、监控和更完整的恢复机制。当前无自动重试或 callback 失败补偿，不应当作生产风控使用。

比赛官方 Execution 要求链上 Reactive 交易及 callback，真实测试网部署已于 2026-11-18 完成（见下文公共测试网部署记录）；本地模拟本身仍不满足正式提交门槛。待办：DoraHacks 页面二次核实、依赖许可证确认、公开仓库和短于三分钟视频（本轮用户明确禁止上传/录制，因此未执行）。

原始项目代码采用 MIT；官方 vendored Omni 库文件标为 UNLICENSED，不能推定已获 MIT 授权。详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
## 公共测试网部署记录（2026-11-18，UTC）- 部署钱包：0x589fb8DB3baf86eadf0A6721090404AD848196B7；源链 Base Sepolia（84532），Reactive 链 Lasna（5318007）；模型 modelId：0xfb48a5f532432e338fd88274bd52f8f08c30dd54c6464a1910e6f3c210ddff87。- RiskSignal（源合约，Base Sepolia）：0x139821e60fE32B4cAB7bD0E18E7dC8F992863190；部署交易 0xd324cd214f3c4648894ace0d5327b4d96f5821ca7fb2027d7e95468457fafb19。- RiskGuardReactive（Lasna）：0x06D6cae8fBB482b3A9381620062a3B31227097c2；部署交易 0xfbc2fea8aa03c81070974e6ff4a721ffb0f8247fe5a72f6038b423bf7600fb80（Lasna 区块 8641273）。- GuardedVault（回调合约，Base Sepolia）：0x69bF0521645Bf03779f07eC97d3ACb8FFB41377F；部署交易 0x490ae49a643c8b9dda4f54e3c2b4ad41125fe253010c7abb58c41eadfdd3949c。- setRecipient 交易（Lasna）：0x5cd6d03556d564241dda55afe09aa1f0c6db4f8ffb457e25af54c58684b3fdc7。- 水龙头换币：0.021 测试 ETH 换 2.1 lREACT，交易 0x3571ff6d0122693cae06fce61e9331dbe50abbe06b93679e07928f0fcb0fb164（Base Sepolia 区块 60349529）；Lasna 余额由 1.0 升至 3.1 lREACT，部署与演示后余额约 1.0148 lREACT；Base Sepolia 余额约 0.01794 测试 ETH。- 演示（npm run demo:testnet，真实链上回调，无模拟）：shock 场景 riskBps 9912、序列 5，源交易 0xcea3d9e144ed86248eac7fbb080a1703c2c6a3272e5cfd1dc4b7e97b652f892e，Reactive 交易 0xfd22b7ee324d78b9671deff83d1734e591e26d419527d1ccbc0dfa07ddf367c0，回调交易 0xe4c18bae33cc3c393bbd319d8bcde7db994cd88c152ac464ff019295a366300e，暂停 true，端到端 3191 毫秒；recovery 场景 riskBps 112、序列 6，源交易 0xc589e5313a888e4d30c291598a6499a3f904ef9b77e7a742494da0f7537f6380，Reactive 交易 0x3d9f40972c49d7e6b45352f1f92d3d3840d91e59280ecb9e1a8d4a0fadd3313c，回调交易 0x37ec0ed87c0d9bbba96e1c78d066b0c3a1408080f4f9d6fd58fbadcdaf924f2b，暂停 false，端到端 3186 毫秒。完整记录见 deployments/testnet-demo.json。- 证据校验：npm run check:evidence 通过（PASS，退出码 0）。注意该脚本校验的是本地 Anvil 证据文件 deployments/local-demo.json（四个本地场景），不是测试网演示；测试网演示证据见 deployments/testnet-demo.json，success 为 true。- 部署过程说明：npm run deploy:testnet 前三次均在 Lasna 的 RiskGuardReactive 部署一步失败，Lasna RPC 返回 transaction gas price below minimum: gas tip cap 0, minimum needed 1，即节点要求至少 1 wei 的小费，而 ethers 默认小费为 0。改用 maxPriorityFeePerGas 1 gwei、maxFeePerGas 200 gwei 后（见 scripts/resume-testnet.mjs），用第三次运行部署的源合约续跑完成部署。前三次运行各部署了一个源合约，另两个未接入后续流程的源合约为 0xFbA1d039457ca3B9A2eBFc87148a98B5E063aEa2（部署交易 0x5abdcc446b9000202dfb34ef8f4d12b224633b29ea61a104a0ec27ac28a651b6）与 0x5890aDD49F82580328f4B348C33bb8592A0785DC（部署交易 0xe569677bb345f0ccf1d784c75da85a1c8557395880bc301b09592cf8740ee40a）。- 水龙头地址校验和说明：文档中所写 0x2afaFD298b23b62760711756088F75B7409F5967 有一位大小写错误，正确的 EIP-55 校验和地址为 0x2afaFD298b23b62760711756088F75B7409f5967（同一地址，仅大小写不同）；换币脚本见 scripts/faucet-swap.mjs，记录见 deployments/faucet-swap.json。- 链上记录文件：deployments/testnet.json（部署，状态 DEPLOYED）、deployments/testnet-demo.json（演示）、deployments/faucet-swap.json（换币）。