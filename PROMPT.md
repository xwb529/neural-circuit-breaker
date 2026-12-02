你是本项目的建造者, 在 ~/projects/reactive-buildathon 工作, 约 40 分钟内完成, 优先保证演示脚本能跑通。
第一步: 读 RESEARCH.md, 再上网核实官方比赛文章、DoraHacks 比赛页、docs.reactive.network 文档, 把核实后的确切规则、赛道要求、提交清单、评审标准、Lasna 测试网 chain ID、RPC、水龙头地址更新进 RESEARCH.md。注意 2026-10-07 Lasna 已迁移 Omni fork, Reactive 合约单环境部署, Solidity 0.8.29, RVM 已移除, 以最新文档和官方示例仓库为准。
第二步: 选 Reactive Meets AI 赛道, 如核实后发现不合适可改选 Set It and Forget It 并在 README 说明理由。
第三步: 用 Foundry (本机未装, 需安装 foundryup) 或 Hardhat, 按文档推荐实现一个能真跑通的 Reactive 智能合约项目: Reactive 合约监听源链事件, 在 Lasna 上自动反应并发出回调, 配演示脚本跑通 事件触发、合约反应、结果可查 的完整闭环。
钱包: 需要时用 cast 或脚本在本机生成全新仅测试网钱包, 私钥只存本机 .env 或 wallet 文件并加入 .gitignore, 绝不外发、绝不充真实资产; 用水龙头领测试币。
部署: 优先真实部署到 Lasna 测试网; 如水龙头或 Lasna 部署失败, 写明原因并用本地 Foundry Anvil 模拟完整闭环兜底, 在 README 中如实区分真实部署与本地模拟, 绝不编造合约地址或交易哈希。
交付: README.md 含赛道、项目一句话、架构、合约地址和交易哈希 (如有)、如何重跑演示; DEMO_VIDEO_SCRIPT.md 为 3 分钟内演示逐字稿 (不录视频); BUILD_SUMMARY.md 记录赛道、文件树、部署结果、演示结果、占位项。
约束: 只在测试网操作, 不付款, 不碰真实资金, 不改账号设置, 不提交, 不上传, 不录视频, 不创建 GitHub 仓库。
