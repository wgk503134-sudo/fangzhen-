# 组网演示平台 — WireGuard 专用独立仓库

**不含 3D / CAD / 工具检测**，仅包含 Phase 3.5 组网模块，可独立克隆运行。

## 技术栈

- 后端：**Node.js + Express**（`backend/server.js`）
- 前端：**Vue 3 + Vite**（`frontend/`）
- 脚本：PowerShell + Node 设备模拟

## 目录结构

```
├── backend/          # Express API（仅 /api/network/*）
├── frontend/         # Vue 组网页面
├── config/           # network-demo.json + tools.json
├── scripts/network/  # 测试脚本、预检、设备模拟
├── demo-data/        # 报告与运行时输出
├── docs/             # WireGuard 演示文档
└── start-demo.ps1    # 一键启动
```

## 快速开始

```powershell
git clone -b main https://github.com/wgk503134-sudo/fangzhen-network.git
cd fangzhen-network

# 1. 启用 WireGuard GUI 中的 wg-demo
# 2. 确认 ping 10.66.66.1 通

.\start-demo.ps1
# 浏览器: http://localhost:5173/network-demo

# 预检
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\network\reset-demo-state.ps1
```

## 配置

编辑 `config/network-demo.json` 修改 ECS IP、WireGuard 地址、设备端口。

编辑 `config/tools.json` 中的 WireGuard 路径（如非默认安装位置）。

## 部署模式

默认 **wireguard-only-single-ecs**：18 个设备跑在 ECS，经 VPN 访问。

本机 9 端口模拟（可选，无 ECS 时）：

```powershell
powershell -File .\scripts\network\start-device-sim.ps1
```

## 与完整平台的关系

| 仓库 | 内容 |
|------|------|
| [fangzhen-network](https://github.com/wgk503134-sudo/fangzhen-network) | **仅组网**（本仓库） |
| [fangzhen-](https://github.com/wgk503134-sudo/fangzhen-) | 完整演示平台（3D/CAD/组网/监控） |

## 主要 API

- `GET /api/network/wireguard/status`
- `POST /api/network/wireguard/test-all-groups`
- `POST /api/network/wireguard/run-acceptance-demo`

## 依赖环境

- Node.js 18+
- Windows + WireGuard（`wg-demo` 隧道）
- ECS 上 `wg-demo-devices` 服务（或本机 device-sim）
