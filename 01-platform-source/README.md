# Bidding Demo Platform v0.5

Browser-based interactive bidding demonstration platform skeleton.

## Architecture

```
01-platform-source/
├── frontend/          # Vue 3 + Vite SPA
│   └── src/views/
│       ├── Dashboard.vue       # Home page with module cards
│       ├── ToolsCheck.vue      # Tool detection UI
│       ├── ThreeDDemo.vue      # 3D module placeholder
│       ├── CadDemo.vue         # CAD module placeholder
│       └── NetworkDemo.vue     # Network module placeholder
├── backend/           # Node.js + Express API
│   └── server.js
├── scripts/
│   └── check-tools.ps1         # Tool detection (Phase 0)
├── config/
│   └── tools.json              # Tool paths (no hardcoded paths)
├── docs/                        # Documentation
├── start-demo.ps1              # One-click launcher
└── README.md
```

## APIs

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Health check |
| GET | `/api/tools/config` | Return tools.json content |
| GET | `/api/tools/check` | Run check-tools.ps1, return report |

## Install Dependencies

```powershell
cd D:\bidding-demo-work\01-platform-source

# Install backend
cd backend
npm install

# Install frontend
cd ..\frontend
npm install
```

Or just run `start-demo.ps1` — it auto-installs if `node_modules` is missing.

## Start the Platform

```powershell
cd D:\bidding-demo-work\01-platform-source
.\start-demo.ps1
```

This starts:
- **Backend** at `http://localhost:3070`
- **Frontend** at `http://localhost:5173`

Press `Ctrl+C` to stop both services.

### Start Manually

```powershell
# Terminal 1 — Backend
cd D:\bidding-demo-work\01-platform-source\backend
node server.js

# Terminal 2 — Frontend
cd D:\bidding-demo-work\01-platform-source\frontend
npx vite
```

## Access

| URL | Page |
|-----|------|
| http://localhost:5173 | Dashboard (home) |
| http://localhost:5173/tools-check | Tool detection |
| http://localhost:5173/3d-demo | 3D module placeholder |
| http://localhost:5173/cad-demo | CAD module placeholder |
| http://localhost:5173/network-demo | Network module placeholder |
| http://localhost:3070/api/health | Backend health check |

## Re-run Tool Detection

**From the browser:** Open **Tools Check** page → click **Re-run Check**.

**From the command line:**
```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File "D:\bidding-demo-work\01-platform-source\scripts\check-tools.ps1"
```

Reports are generated to:
```
D:\bidding-demo-work\02-demo-data\outputs\reports\check-tools-report.json
D:\bidding-demo-work\02-demo-data\outputs\reports\check-tools-report.txt
```

## Phase Roadmap

| Phase | Module | Status |
|-------|--------|--------|
| 0 | Tool detection | ✅ Complete |
| 0.5 | Platform skeleton | ✅ Current |
| 1.0 | 3D visualization | 🚧 Planned |
| 2.0 | CAD drawing | 🚧 Planned |
| 3.0 | Network topology | 🚧 Planned |
