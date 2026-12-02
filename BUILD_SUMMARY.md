# Build Summary — 2026-11-17 UTC

## 赛道和项目

- 赛道：**Reactive Meets AI**，未切换。神经网络实际在运行时推理，其结果决定 Reactive 回调；符合官方文章的 AI 必须进入运行系统的要求。
- 项目：**Neural Circuit Breaker** — 神经网络风险事件经 Reactive Omni 驱动跨链模拟金库暂停/恢复。
- 完成策略：先官方核实 → 固定 Omni 依赖 → 新钱包与测试网预检 → 完整本地闭环 → 可查询证据与交付文档。

## 文件树

```text
.
├── README.md                    # 架构、重跑、地址/哈希、边界和真实部署状态
├── RESEARCH.md                  # 已核实规则、链参数、DoraHacks 访问限制
├── DEMO_VIDEO_SCRIPT.md          # 2:35 中文逐字稿；未录制
├── BUILD_SUMMARY.md
├── LICENSE                      # 原创代码 MIT
├── THIRD_PARTY_NOTICES.md        # 官方库 UNLICENSED 的许可待确认
├── .gitignore
├── foundry.toml                 # solc 0.8.29 / Cancun / optimizer
├── package.json
├── package-lock.json            # ethers 6.17.0 + 完整依赖锁
├── contracts/
│   ├── RiskSignal.sol           # 授权发布者、模型标识与有效期
│   ├── RiskGuardReactive.sol    # onlySystem、订阅、过滤、滞回与 typed callback
│   ├── GuardedVault.sol         # proxy + sender 双重鉴权、乱序/重放保护
│   └── mocks/MockSystem.sol     # 仅本地的系统与回调代理替身
├── model/weights.json           # 实际训练的 3→6→1 神经网络
├── scripts/
│   ├── setup.sh                 # 本机项目内安装 Foundry + npm ci + build
│   ├── model.py                 # 无外部 Python 依赖的训练/推理
│   ├── common.mjs               # 本机钱包、部署、ABI、公用函数
│   ├── demo.mjs                 # 三节点、本地显式 relay、四情景与安全断言
│   ├── inspect.mjs              # 独立 RPC 状态与收据核验
│   ├── check-evidence.mjs       # 保存证据检查
│   ├── preflight.mjs            # 测试网链 ID、余额、水龙头只读检查
│   └── testnet.mjs              # 公网测试网部署/只等待真实回调
├── test/RiskGuard.t.sol         # 18 项测试（含 128 次 fuzz）
├── vendor/reactive-lib-omni/     # 未修改官方源码 + UPSTREAM commit
├── deployments/
│   ├── local-demo.json          # 本次真实本地部署/交易/检查结果
│   ├── inspection.txt           # 独立进程从运行中 RPC 核验结果
│   ├── test-results.txt          # 18/18 通过
│   ├── testnet-preflight.json   # chain ID/零余额/水龙头访问记录
│   └── testnet-attempt.json     # BLOCKED_UNFUNDED，无广播交易
└── research/                    # 官方网页、转换文字、Omni 示例和 API 快照
```

不分发/不提交：`wallet/`（私钥 0600、目录 0700）、`.foundry/`、node_modules、out、cache、日志。均加入 gitignore。原项目已有 PROMPT.md、codex.log 和部分 research 文件，未删除。

## 核实结果

- 比赛时间：2026-11-05 到 2026-12-05；精确截止时刻和时区尚未核实。官方文章给出三赛道、金额、提交四项及评审四项等权 1–5 分。
- DoraHacks 官方链接的首页/详情访问均 HTTP 405，浏览工具也无法读取。**未声称完成平台新增规则核实**。
- Lasna 5318007、RPC `https://lasna-rpc.rnk.dev/`、系统 0x888…888，已用实际 RPC 验证 chain ID 与系统代码存在。
- 2026-10-07 Omni 迁移后单环境、solc 0.8.29、RVM 移除。
- 发现官方 demos `main` 仍含 RVM；已改核对 **omni** 分支 `CallbackSender/Recipient`，依据当前 docs 取公网 RPC 与 callback proxy。没有采用示例里的早期私有 RPC/代理。

## 部署结果（如实）

**公网：未部署，无地址、无交易哈希。** 新生成的测试网钱包地址保存在 `testnet-preflight.json`，私钥只在被忽略的本地 `wallet/testnet.json`。

- Lasna、Base Sepolia、Ethereum Sepolia 新钱包余额均为 0。
- Lasna faucet 要求先在 Sepolia 使用测试 ETH 调用 payable request；当前没有可发送的测试 ETH。
- 检查了 Base 官方免费领币列表以及一个列出的免费入口，涉及账号/身份交互，未修改账号、未绕过验证、未付款；未领到测试币。
- 真实部署命令已执行，余额保护在广播前返回 `BLOCKED_UNFUNDED`，`broadcastTransactions=[]`。
- Lasna 并非 RPC 故障；本次阻塞是**测试币未获取**，不是已经尝试交易后出现的合约部署 revert。

**本地：实际部署成功并完成闭环。** 三个隔离的 Anvil 节点分别模拟 origin / Reactive / destination，全部只监听 127.0.0.1。具体地址和部署哈希在 README 与 `local-demo.json`，这些不是公网合约。

## 演示与验证结果

- calm：78 bps → callback → paused false。
- shock：9912 bps → callback → paused true；模拟操作拒绝。
- hysteresis：5034 bps → 无 callback → 保持 paused true。
- recovery：112 bps → callback → paused false；模拟操作允许。
- 最终源序号 4、Reactive 决策 3、接受 callback 3。
- 源事件重放、callback 重放均不重复生效；伪造 react、直接 callback 调用被拒绝。
- 独立 `npm run inspect` 从三节点读取状态并核实四组源交易/Reactive 交易与三笔 callback 收据，`allSavedReceiptsVerified=true`。
- `forge test -vv`：**18 passed, 0 failed**，含 128 次 fuzz。
- 安装时旧 ethers 6.15.0 报两个 npm advisory，已更新锁定 **6.17.0**；安装审计结果 **0 vulnerabilities**。
- 本地 relay/MockSystem 不验证真实 Reactive 订阅服务、共识、费用、重组、重试；本地耗时不是网络性能数据。

## 占位项与正式提交门槛

没有假地址、假哈希或假领币结果；未完成项使用明确状态，不用看似真实的占位地址。

1. 免费测试币与公网真实部署，以及完整事件→Reactive→callback 交易证据。
2. DoraHacks 平台新增规则、精确截止时间/时区和可能的额外表单字段。
3. 官方 Omni 库文件标 UNLICENSED，需官方澄清许可；原创 MIT 不覆盖该依赖。
4. 公开仓库与实际小于三分钟视频。**本轮按用户要求不创建、不上传、不提交、不录制。**
5. 生产级模型/数据源与治理、资金/债务监控、失败补偿、部署续跑、跨链延迟处理均未实现，不是生产系统。

官方比赛 Execution 要求真实链上 reactive transactions 与 callbacks；**本地兜底演示通过，不等于已经满足正式参赛的 Execution 门槛**。
