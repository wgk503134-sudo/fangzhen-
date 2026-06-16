# WireGuard 组网演示脚本 — Phase 3.5

## 1. 演示前检查

- [x] WireGuard GUI 中 `wg-demo` 已启用（Active）
- [x] `ping 10.66.66.1` 成功
- [x] ECS 上 `wg-demo-devices` 服务正常（6 组 × 3 设备 = 18 端口）
- [x] 平台 `http://localhost:5173/network-demo` 可打开
- [x] 后端 `http://localhost:3070` 运行中

## 2. 现场演示顺序

1. **刷新 WireGuard 状态**
   - 点击 "🔄 刷新 WG 状态"
   - 确认状态栏：WireGuard active、Peer 已握手

2. **展示拓扑**
   - 左侧拓扑图显示公网 ECS → 6 组设备
   - 底部招标评分对齐表自动更新

3. **一键组网验收演示**
   - 点击 "🚀 一键组网验收演示"
   - 自动执行 6 项测试：
     - WireGuard 状态检测
     - 6 组全连通测试（18 个设备状态请求）
     - 传输测试（90 次请求）
     - 控制指令测试（query_status/start/stop）
     - 公网业务数据不可获取验证
     - 独占锁演示
   - 显示 PASS/FAIL 结论
   - 生成 JSON + HTML 报告

4. **查看报告**
   - 报告路径：`outputs/reports/network-wireguard-acceptance-*.json`
   - HTML 报告可在浏览器打开

## 3. 兜底方案

- **如果 WG 状态 inactive**：检查 WireGuard GUI 中 wg-demo 是否 Activate
- **如果设备服务异常**：SSH 到 ECS 检查 `systemctl status wg-demo-devices`
- **如果公网暴露检测 FAIL**：确认 ECS 安全组未放行 18081-23083 端口
- **稳定性测试耗时**：演示可使用 `run-acceptance-demo`（30-60 秒），完整 5 分钟测试单独执行 `stability-5min`

## 4. 报告位置

```
02-demo-data/outputs/reports/
├── network-wireguard-acceptance-latest.json
├── network-wireguard-acceptance-latest.html
├── network-wireguard-acceptance-{yyyyMMdd-HHmmss}.json
└── network-wireguard-acceptance-{yyyyMMdd-HHmmss}.html
```
