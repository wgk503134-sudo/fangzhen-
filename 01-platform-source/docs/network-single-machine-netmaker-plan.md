# Single-Machine Netmaker Demo Plan

## Topology

```
+----------------------------------------------------------+
|  Windows Host (bidding-demo-work)                         |
|                                                           |
|  +------------------+  +-----------------------------+    |
|  | Bidding Platform |  | WSL2 / Ubuntu VM            |    |
|  | (Node.js+Vue)    |  |                             |    |
|  | localhost:5173    |  | Netmaker Server            |    |
|  | localhost:3070    |  | (docker or binary)         |    |
|  +------------------+  | API: https://172.x.x.x:443  |    |
|                         +-----------------------------+    |
|  +------------------+  +-----------------------------+    |
|  | Device Simulator |  | netclient (optional)        |    |
|  | Ports: 18081-83  |  | Join Netmaker network       |    |
|  |        19081-83  |  | Creates wg interface        |    |
|  |        20081-83  |  +-----------------------------+    |
|  +------------------+                                     |
+----------------------------------------------------------+
```

## Roles

| Component | Location | Role |
|---|---|---|
| **Bidding Platform** | Windows host | Frontend + Backend + APIs |
| **Netmaker Server** | WSL2 / Ubuntu VM | Network control plane |
| **netclient** | Windows host or VM | Node agent, joins network |
| **WireGuard** | Windows host | Data plane tunnel interface |
| **Device Simulators** | Windows host (9 ports) | Simulated IoT devices |

## Port Plan

| Service | Ports |
|---|---|
| Platform Frontend | 5173 |
| Platform Backend | 3070 |
| Netmaker API | 443 (or custom) |
| Netmaker Dashboard | 80/443 |
| WireGuard | dynamic (UDP) |
| Device Sim Group 1 | 18081-18083 |
| Device Sim Group 2 | 19081-19083 |
| Device Sim Group 3 | 20081-20083 |

## When is Netmaker API "connected"?

- `netmaker.enabled = true`
- `baseUrl` and `apiToken` and `networkId` are all set
- `GET /api/networks/{id}` returns HTTP 200 with valid JSON
- Dashboard shows `Netmaker API: connected`

## When is WireGuard "tunnel active"?

- `wg show` returns at least one `interface:` entry
- `wg show {iface}` shows `peer:` entries
- Dashboard shows `Tunnels: N` where N > 0

## Single-Machine Demo vs Production

| Aspect | Demo | Production |
|---|---|---|
| Netmaker Server | WSL2/VM on same host | Dedicated Linux VPS |
| Nodes | All on localhost or VM | Physically distributed |
| WireGuard | Local loopback | Real public IPs |
| Public relay | localhost | Public cloud relay |
| Latency | ~0ms (same machine) | Real network RTT |
| Device sims | Real local HTTP | Real IoT hardware |
| TLS | Self-signed or disabled | Real certificates |

## Next Steps to Enable Netmaker

1. Install WSL2 or Ubuntu VM
2. Install Netmaker Server (docker-compose or binary)
3. Configure `netmaker.baseUrl`, `apiToken`, `networkId` in `network-demo.json`
4. Set `netmaker.enabled = true`
5. Click "Netmaker Status" in NetworkDemo page
6. Expected: `Netmaker API: connected`
7. Install netclient on Windows or VM
8. Join network, verify `wg show` has interface

## Current Status (Phase 3.2)

- [x] Platform running on Windows
- [x] 9-port device simulator
- [x] WireGuard tools installed (GUI + wg CLI)
- [x] Connectivity tests (real-http, 3 groups)
- [x] Lock system
- [ ] WSL2 / Ubuntu VM
- [ ] Netmaker Server
- [ ] netclient
- [ ] WireGuard tunnel active
