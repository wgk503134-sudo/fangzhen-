# CAD + 3D 模块（可独立移植）

本目录来自 `things3deditor/platform`，包含 **CAD 工程图纸** 与 **3D 编辑器** 所需的完整前端源码与静态资源，可在其他 Vue 3 项目中直接使用或按需拷贝。

## 快速运行（独立演示）

```powershell
cd 03-cad-3d-modules
npm install
npm run dev
```

浏览器访问：

- CAD：`http://localhost:5173/cad-editor`
- 3D：`http://localhost:5173/three-editor`

> 若从仓库根目录的 `01-platform-source` 整体启动，请以该目录 README 为准；本目录为 **仅 CAD/3D 的完整前端包**。

## 移植到其他项目

### 方式 A：整包复制

将整个 `03-cad-3d-modules` 作为子项目，或合并 `src/`、`public/`、`scripts/` 到目标工程。

### 方式 B：按需拷贝

参见 `MODULE-MANIFEST.json` 中的 `modules.cad` / `modules.threeD` / `modules.shared` 路径列表。

**必须一并拷贝的共享层：**

| 类型 | 路径 |
|------|------|
| 连线规则 Store | `src/stores/connectionRules.ts` |
| 工具注册 Store | `src/stores/sceneToolRegistry.ts` |
| 演示日志/评分 Store | `src/stores/demo.ts` + `data/scoreItems.ts` 等 |
| 共享校验 | `src/utils/sharedConnectionValidation.ts` |
| 共享规则数据 | `src/data/sharedConnectionRules.ts` |
| 全局样式 | `src/styles/global.scss` |

**路由示例：**

```ts
{ path: 'cad-editor', component: () => import('@/views/CadEditor.vue') },
{ path: 'three-editor', component: () => import('@/views/ThreeDEditor.vue') },
{ path: 'training/:uploadId', component: () => import('@/views/TrainingViewer.vue') },
```

**依赖（package.json）：** Vue 3、Vue Router、Pinia、Element Plus、`three@0.131.3`、`@gltf-transform/*`、`meshoptimizer`。

## 静态资源

| 资源 | 说明 |
|------|------|
| `public/models/security/*.glb` | 3D 安防模型库 |
| `public/glb-viewer.html` + `public/libs/` | GLB 预览页（3D 上传验证打开） |
| `public/images/devices/` | CAD 设备缩略图 |
| `public/images/devices/cad_local_symbol_library/` | CAD 本地工程图例库 |

构建前可执行：

```powershell
npm run copy:viewer-libs   # 同步 three.js 到 public/libs
npm run export:device-photos
npm run export:models      # 可选：重新生成 GLB
```

## 与组网模块关系

本包 **不含** 虚实组网（Network）模块；组网见同仓库 `fangzhen-network` 分支或 `network-only` 克隆。

## 文件清单

完整路径索引见 **`MODULE-MANIFEST.json`**（由 `platform/scripts/export-cad-3d-modules.mjs` 生成）。
