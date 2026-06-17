# 组网模块（Network Module）— Phase 3.5

WireGuard 单 ECS 部署模式下的组网演示模块：6 组 × 3 设备、连通/隔离/传输/控制/恢复/独占锁、一键 14 项验收。

## 目录结构

```
network-module/
├── README.md
├── config/                          # 组网配置
│   ├── network-demo.json            # 6 组设备、WireGuard IP、端口映射
│   ├── network-isolation-rules.json # 组间隔离规则
│   └── network-recovery-policy.json # 断线恢复策略
├── backend/
│   └── network-api.js               # 从 server.js 提取的 /api/network/* 路由
├── frontend/
│   └── src/views/NetworkDemo.vue    # 组网演示页面（14 项测试 UI）
├── scripts/network/                 # PowerShell 测试与预检脚本
│   ├── reset-demo-state.ps1         # 演示前 READY 预检
│   ├── check-wireguard.ps1
│   ├── auto-recovery-test.ps1
│   ├── exclusive-lock.ps1
│   ├── test-*.ps1
│   ├── device-sim/server.js         # 本机 9 端口模拟（可选，ECS 模式不用）
│   └── network-report-template.html
├── docs/
│   ├── network-wireguard-demo-script.md
│   ├── network-netmaker-integration.md
│   └── network-single-machine-netmaker-plan.md
└── demo-data/outputs/reports/       # 验收报告样例
```

## 部署模式

当前默认：**wireguard-only-single-ecs**

- ECS 公网：`42.193.171.9`
- ECS WireGuard IP：`10.66.66.1`
- Windows WireGuard IP：`10.66.66.2`
- 接口名：`wg-demo`
- 18 个设备端口：`18081-18083` … `23081-23083`

## 与主平台集成

本模块源码仍嵌入在完整平台中：

| 本目录 | 主平台路径 |
|--------|------------|
| `backend/network-api.js` | `01-platform-source/backend/server.js`（约 1891–3829 行） |
| `frontend/.../NetworkDemo.vue` | `01-platform-source/frontend/src/views/NetworkDemo.vue` |
| `config/*.json` | `01-platform-source/config/` |
| `scripts/network/*` | `01-platform-source/scripts/network/` |

主平台路由注册见 `frontend/src/main.js` → `/network-demo`。

## 主要 API（节选）

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/network/wireguard/status` | WG 状态（含 VPN 可达性回退） |
| POST | `/api/network/wireguard/test-all-groups` | 18 设备连通 |
| POST | `/api/network/wireguard/run-acceptance-demo` | 一键 14 项验收 |
| POST | `/api/network/wireguard/recovery-test-auto` | 自动断线恢复 |
| POST | `/api/network/wireguard/group-isolation-test` | 组间隔离 |
| GET | `/api/network/wireguard/report/latest` | 最新验收报告 |

完整列表见 `backend/network-api.js`。

## 快速启动（在主平台中）

```powershell
# 1. 启用 WireGuard GUI 中的 wg-demo 隧道
# 2. 启动平台
cd D:\bidding-demo-work\01-platform-source
.\start-demo.ps1

# 3. 预检
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\network\reset-demo-state.ps1

# 4. 浏览器
# http://localhost:5173/network-demo
```

## 演示前检查

- [ ] `ping 10.66.66.1` 0% 丢包
- [ ] ECS 上 `wg-demo-devices` 服务 active
- [ ] 预检脚本 `READY` 或至少 18/18 设备 PASS
- [ ] 后端 `http://localhost:3070/api/health` 正常

## 版本说明

- Phase 3.0：基础组网 API + 设备模拟
- Phase 3.4：WireGuard 单 ECS 真实隧道模式
- Phase 3.5：14 项一键验收、断线恢复、电视墙、wg.exe 权限回退检测
