# Reactive Omni Buildathon — 已核实调研

核实时间：2026-11-17 UTC。原文件误写 11 月 18 日，本次已纠正。优先依据官方 2026-11-04 比赛文章、当前 Omni 文档、固定版本官方 Solidity 库；不把旧 RVM 教程当作当前规范。

## 规则与证据

- 官方文章：https://blog.reactive.network/reactive-omni-buildathon-thirty-days-to-find-out-what-one-second-buys/ （HTTP 200；原始页及文字保存于 `research/rules.*`）。比赛 2026-11-05 开始，2026-12-05 截止；**确切截止时刻和时区文章未给出，仍需平台确认**。
- 官方文章链接的 DoraHacks 页面：https://dorahacks.io/hackathon/reactive-omni-buildathon ，详情 `/detail`。两次 urllib 请求均 HTTP 405，浏览工具也无法读取。**没有核实到平台新增条款、表单字段、精确截止时刻或嘉宾评委；以下比赛规则从主办方文章核实，不声称 DoraHacks 已完整核实。**
- 总奖金 USD 5,500，以 REACT 支付。Every Second Counts：第一 2,000、第二 250；Set It and Forget It：第一 2,000、第二 250；Reactive Meets AI：第一 1,000。
- Every Second Counts：重视时延的 DeFi，源/目标为 Unichain Sepolia、Base Sepolia 或两者，Reactive 中间层必须 Lasna；鼓励报告从源事件到回调的完整时延。
- Set It and Forget It：支持链上的实用个人自动化；可用 Reactive 主网或 Lasna（本项目仅测试网）。
- **Reactive Meets AI（本项目选择）**：神经网络必须在运行系统中参与决策、解释事件或被事件触发，仅使用 AI 写代码不符合；可用 Reactive 主网或 Lasna，本项目仅 Lasna 目标与本地模拟。
- 作品应在赛事期间构建；已有作品只能作依赖，不能作为作品本身提交。提交时仓库须公开且开源。
- Base Sepolia 的定时、冷却和截止使用时间戳而非区块数。

## 提交清单（本轮不提交）

1. DoraHacks 注册并选赛道（本轮不操作账号）。
2. 公开开源代码仓库链接（本轮只准备本地源码与许可证，不创建仓库、不上传）。
3. 真实部署的合约地址。
4. 若干真实交易哈希，证明源链事件 → Reactive 交易 → 回调完整链路。
5. **严格小于三分钟**的演示视频（本轮只提供逐字稿，不录制）。
6. 建议附运行说明和可复核结果。本地模拟不替代比赛要求的真实链上交易。

## 评审

Reactive 团队评审；嘉宾另在 DoraHacks 公布但本次未核实。四项等权，每项 1–5 分：

- Execution：是否运行，能否看到链上 Reactive 交易与其回调；缺少这些不再继续评分。
- Integration：Reactive 合约是否承担实际工作。
- Usefulness：是否解决真实用户问题。
- Craft：代码可读、演示可用、文档能重跑。

## 当前 Lasna 参数与水龙头

来源：https://docs.reactive.network/reactive-mainnet → 当前重定向 https://dev.reactive.network/reactive-mainnet （HTTP 200，`research/network.*`）。

| 参数 | 确切值 |
| --- | --- |
| 网络 | Reactive Lasna |
| Chain ID | **5318007** |
| RPC | **https://lasna-rpc.rnk.dev/** |
| 测试币 | lREACT |
| 浏览器 | https://lasna.reactscan.net/ |
| 系统合约 / Lasna callback proxy | **0x8888888888888888888888888888888888888888** |
| Ethereum Sepolia faucet 合约 | **0x9b9BB25f1A81078C544C829c5EB7822d747Cf434** |
| Base Sepolia faucet 合约 | **0x2afaFD298b23b62760711756088F75B7409f5967** |
| 官方水龙头说明地址 | https://dev.reactive.network/reactive-mainnet#reactive-faucet |

水龙头不是无条件 HTTP 领币 API：需在 Ethereum Sepolia 或 Base Sepolia 用**测试 ETH**转账，或调用 `request(address)` 附带测试 ETH；兑换 1 测试 ETH = 100 lREACT，每笔最多 5 测试 ETH / 500 lREACT，超过部分丢失。本项目绝不购买任何币或发送真实 ETH。新钱包若无测试 ETH，不能凭空执行该领币交易；如无法无账号免费领到测试币，必须记录阻塞，不能伪称领取成功。

源/目标链表：https://docs.reactive.network/origins-and-destinations → https://dev.reactive.network/origins-and-destinations （`research/origins.*`）。Base Sepolia chain ID **84532**，callback proxy **0x476F44b11F5C942c58f4c8E3d0300E5710743585**；Ethereum Sepolia **11155111**；Unichain Sepolia **1301**。不混合测试网和主网。

## Omni 技术规范（已核实）

- 官方迁移公告：https://blog.reactive.network/lasna-testnet-completes-migration-to-omni-fork/ （HTTP 200，`research/migration.*`）：**2026-10-07** Lasna 迁移；RVM 移除，Reactive 合约单环境单次部署，标准 Solidity **0.8.29**。
- https://dev.reactive.network/reactive-contracts ：继承 `AbstractReactive`，构造器 `SYSTEM.subscribe`，`react(LogRecord)` 必须 `onlySystem`；系统地址 0x888…888。
- 回调使用 **`SYSTEM.requestCallbackV_1_0(CallbackConfiguration_V_1_0)`**，不使用旧式 `Callback` 事件。payload 第一个 ABI 参数必须为 `address(0)` 占位，由网络替换成请求回调的 Reactive 合约地址。
- https://dev.reactive.network/callback-contracts ：继承 `AbstractCallback(proxy, reactive)`；入口同时检查 `onlyServiceProvider` 和 `onlyCallbackSender`；先部署 Reactive，再 callback，再 owner 设置 recipient。
- https://dev.reactive.network/economy ：Reactive 和 callback 各自需余额/预存款支付测试网执行费；债务会阻止执行；callback gas 最少 100,000，本项目用 1,000,000。
- 官方示例 https://github.com/Reactive-Network/reactive-smart-contract-demos ：**main 分支 basic 仍为旧 RVM 代码，不采用**（保留 `research/demo-basic.sol` 用于辨别）。已找到 **omni 分支**，固定 commit `d1d854b4d8ded359d73dcd85cda882ec5c9aab49` 的 `src/micro-demos/CallbackSender.sol`、`CallbackRecipient.sol` 与 `CALLBACK.md` 均 HTTP 200，见 `research/omni-*`，确认 0.8.29、双重鉴权、typed callback 和部署顺序。示例 markdown 中含早期开发网私有 RPC 与旧代理地址，**不使用**，网络参数以当前 docs 链表与 RPC 实查为准。核心依赖以文档直接链接的 **https://github.com/Reactive-Network/reactive-lib-omni** 为准，固定 commit 见 `vendor/reactive-lib-omni/UPSTREAM.md`。
- Foundry 官方入口 https://foundry.paradigm.xyz 本环境 HTTP 403；改从官方 Foundry GitHub 下载 `foundryup`，在项目 `.foundry/` 安装 **v1.9.0**，下载时官方 attestation 检查通过。没有修改系统账号或全局 shell 配置。

## 本项目决策

保留 Reactive Meets AI：运行时真实执行一个用合成数据训练的小型神经网络，输出风险分数；发布到源链，Reactive 验证来源、模型标识、有效期和阈值，触发 callback 暂停模拟金库。它不是资金管理建议或生产风控。自动恢复必须满足较低阈值（滞回），避免抖动。严格区分本地模拟 relay 与真实 Reactive 验证者。

全程测试网；不付款、不改账号、不提交、不上传、不录视频、不创建 GitHub 仓库。新私钥仅在忽略的本地 wallet 文件；不输出、不写入文档或交易记录。

## 本次网络实查与领币结果

`deployments/testnet-preflight.json`：2026-11-17 RPC 实查 Lasna=5318007、Base Sepolia=84532、Ethereum Sepolia=11155111；新钱包三链余额 0。Lasna 系统地址 `eth_getCode` 非空。`deployments/testnet-attempt.json` 部署入口因零余额在广播前退出，无公网部署交易。

Base 官方免费测试币页面：https://docs.base.org/get-started/get-funds （HTTP 200，保存 `research/base-funds.html`）；其中列出 CDP、Alchemy、QuickNode、thirdweb、Chainstack、ethfaucet 等。只读检查了 https://ethfaucet.com/networks/base （官方文档列出的第三方入口，HTTP 200）：页面明确使用 BringID 人类身份验证，未进行身份/账号操作，未领取成功。非官方猜测地址 `https://faucet.reactive.network/` 访问失败；**它不是已核实的当前官方领币接口**。当前官方权威途径仍是上述 Sepolia faucet 合约，要求先有免费测试 ETH。没有主网资产、付款或收费领币行为。
