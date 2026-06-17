# 给代码助手的接入 Prompt

请把 `cad_local_symbol_library` 接入网页版 CAD 编辑器，满足“设备库拖拽实物图片到绘图区后自动转换为标准工程图例”的验收要求。

核心要求：设备实物图片只用于设备库展示；拖入 CAD 画布后必须根据 `symbolType` 转换为 SVG/vector 工程图例，禁止把图片直接贴到 CAD 图纸里。

接入文件：
- `cad-symbol-library.json`
- `src/cadSymbolLibrary.ts`
- `symbols/svg/*.svg`

实现流程：
1. 左侧设备库读取 `deviceLibrary`；
2. 拖拽设备时携带 `device.id`；
3. drop 到 CAD 画布时调用 `mapDeviceToCadSymbol(deviceId)`；
4. 使用返回图例的 `svgPath/defaultWidth/defaultHeight/ports` 创建 CAD 矢量对象；
5. 给 CAD 对象绑定 `deviceId/deviceName/category/symbolType/ports`；
6. 图例支持选中、移动、复制、删除、缩放、保存、二次打开、PDF 导出；
7. 连线时调用 `validateConnection()` 校验起点端口、终点端口和线型；
8. 合规连接允许生成，违规连接提示或拦截。

必须通过测试：
- 枪机摄像机拖入画布生成 CAM 图例；
- 门禁控制器拖入画布生成 ACU 图例；
- 红外探测器拖入画布生成 PIR 图例；
- 拖入后对象是 SVG/vector，不是 image/bitmap；
- 摄像机 RJ45 → 交换机 RJ45，network 允许；
- 摄像机 RJ45 → 电源模块 12V，network 拦截；
- 门禁控制器继电器输出 → 电锁控制端，control 允许；
- 红外探测器报警输出 → 报警主机防区输入，alarm 允许；
- 保存后再次打开图例、端口、连线仍存在；
- PDF 导出后图例和连线不丢失、不乱码。
