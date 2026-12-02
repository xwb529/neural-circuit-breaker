# 2 分 25 秒演示视频脚本（已录制）

演示视频已录制，时长 2 分 25 秒。以下讲稿按**公共测试网已部署、真实回调已通过**的事实编写：RiskSignal（Base Sepolia）`0x139821e60fE32B4cAB7bD0E18E7dC8F992863190`、RiskGuardReactive（Lasna）`0x06D6cae8fBB482b3A9381620062a3B31227097c2`、GuardedVault（Base Sepolia）`0x69bF0521645Bf03779f07eC97d3ACb8FFB41377F`；shock 场景 riskBps 9912 → paused true，recovery 场景 riskBps 112 → paused false。正式视频**严格短于 3 分钟**。

准备：终端 A 位于项目目录，依赖和编译已经完成；终端 B 同目录。关闭含钱包、私钥和 `.env` 的窗口；只展示代码、README 和公开证据 JSON。

## 0:00–0:20｜一句话与诚实状态

画面：README 首段及架构图。

逐字稿：

“这是 Neural Circuit Breaker，参加 Reactive Meets AI。神经网络实时输出风险分数，Reactive 把风险事件变成另一条链上模拟金库的暂停和恢复。本次展示公共测试网真实部署：RiskSignal 在 Base Sepolia，RiskGuardReactive 在 Lasna，GuardedVault 在 Base Sepolia；冲击与恢复的真实回调均已通过。”

## 0:20–0:45｜AI 在运行中参与

画面：`scripts/model.py` 的 forward 和 `model/weights.json`；终端执行：

```bash
python3 scripts/model.py 0.95 0.92 0.90
```

逐字稿：

“这里是一个三输入、六隐藏单元的神经网络，每次发布前真正执行推理，不是只用 AI 写代码。模型用合成数据训练，所以这不是经过市场验证的风控模型。分数、模型文件哈希和输入哈希一起进入源链事件。冲击情景的分数是九千九百一十二。”

## 0:45–1:15｜执行完整闭环

画面：终端 A 执行：

```bash
npm run demo:live
```

逐字稿：

“现在一条命令部署源合约、Reactive 合约和目标合约，运行四组情景。源合约发布 RiskObserved；Reactive 验证来源、模型、序号和有效期，再调用 Omni 的 requestCallbackV_1_0。目标入口同时验证 callback proxy 和 Reactive sender。三个地址对应三个隔离的本地节点。”

## 1:15–1:45｜展示暂停、滞回与恢复

画面：终端 A 输出四组 JSON，突出 riskBps、paused、三种交易哈希。

逐字稿：

“正常风险时允许操作。冲击达到七千的暂停阈值，回调后 paused 变成 true，模拟操作被拒绝。中间区间不发回调，继续保持暂停。只有低于三千五百的恢复阈值，才回调解除暂停。这种滞回防止状态频繁抖动。每一步都有本地交易哈希，重复事件和重复回调不会重复生效。”

## 1:45–2:10｜独立查询证据

画面：终端 B 执行：

```bash
npm run inspect
```

逐字稿：

“我从另一个进程直接查询节点并核对交易收据。源事件序号四，Reactive 决策三次，目标接受三次回调，最后 paused 为 false，操作恢复。检查脚本还逐一验证保存的源交易、Reactive 交易和回调收据，结果都通过。这里的耗时是本机脚本耗时，不能当成 Reactive 网络时延。”

## 2:10–2:35｜边界、测试与下一步

画面：`deployments/test-results.txt`、`deployments/testnet-attempt.json`，最后回到 README。

逐字稿：

十八项合约测试全部通过，包含鉴权、过期、重放、乱序和一百二十八次阈值模糊测试。本地 MockSystem 和转发脚本代替了 Reactive 的网络，不模拟验证者和费用结算。公网脚本只发源事件、等待真实回调，不人工代投。公共测试网部署与真实回调演示均已完成：shock 场景 riskBps 9912 → paused true，recovery 场景 riskBps 112 → paused false，证据见 `deployments/testnet.json` 与 `deployments/testnet-demo.json`。

结束动作：终端 A Ctrl-C，停止本地节点。演示视频已按公共测试网真实部署与回调证据录制（2 分 25 秒），证据见 `deployments/testnet.json` 与 `deployments/testnet-demo.json`。
