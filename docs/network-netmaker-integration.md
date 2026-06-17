# Netmaker Integration Guide

## Netmaker Server Location

| Scenario | Location |
|---|---|
| Single-machine demo | WSL2 / Ubuntu VM on Windows host |
| Production | Dedicated Linux VPS with public IP |

## Configuring network-demo.json

```json
"netmaker": {
  "enabled": true,
  "baseUrl": "https://your-netmaker-server",
  "apiToken": "your-api-token",
  "networkId": "your-network-id",
  "verifyTls": true
}
```

### API Token
- Log into Netmaker Dashboard
- Go to Settings > API Tokens
- Create a token with read access

### networkId
- Create a network in Netmaker Dashboard
- The networkId is shown in the URL or API response

## netclient Installation (Windows)

```powershell
# Download from Netmaker releases
# Place netclient.exe in PATH or configure tools.json:
"netclientExe": "C:\\path\\to\\netclient.exe"
```

## Connected Criteria

| Check | Expected |
|---|---|
| `GET /api/networks/{id}` | HTTP 200 |
| `GET /api/nodes/{id}` | Returns node list |
| Tool: `Netmaker API` | Shows "connected" |

## WireGuard Active Criteria

| Check | Expected |
|---|---|
| `wg show` | At least one `interface:` line |
| `wg show {iface}` | Shows `peer:` entries |
| Tool: `wg CLI` | Shows version + interface count |

## real-http vs netmaker-managed

| Type | Description |
|---|---|
| real-http | Local HTTP device simulators (ports 18081-20083), no WireGuard |
| netmaker-managed | Nodes registered in Netmaker, connected via WireGuard tunnel |

Current demo uses real-http for device simulation.
Netmaker integration enables true VPN mesh networking.
