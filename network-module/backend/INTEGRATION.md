# 后端集成说明

`network-api.js` 是从 `01-platform-source/backend/server.js` 提取的组网模块代码，**不能独立运行**，需挂载到 Express 应用。

## 依赖（由主 server.js 提供）

```javascript
const express = require('express');
const app = express();
const platformDir = path.resolve(__dirname, '..');
const PORT = process.env.PORT || 3070;

// 必须已实现：
// - loadToolsConfig()
// - runPowerShellScript(scriptRelPath, args, options)
```

## 合并方式

**方式 A（当前）**：代码直接写在 `server.js` 第 1891–3829 行，与平台共用进程。

**方式 B（模块化）**：将 `network-api.js` 改为导出函数：

```javascript
module.exports = function registerNetworkRoutes(app, deps) {
  const { platformDir, runPowerShellScript, loadToolsConfig } = deps;
  // ... 原 network-api.js 内容 ...
};
```

在 `server.js` 中：

```javascript
require('./network-api')(app, { platformDir, runPowerShellScript, loadToolsConfig });
```

## 输出目录

组网日志与报告写入（相对 platformDir）：

- `../02-demo-data/outputs/network/`
- `../02-demo-data/outputs/logs/network/`
- `../02-demo-data/outputs/reports/`
