# 集成指南

## 复制文件

建议复制到：

```text
src/assets/cad-symbols/
```

## TypeScript 引入

```ts
import {
  deviceLibrary,
  cadSymbolLibrary,
  getCadSymbolByType,
  mapDeviceToCadSymbol,
  validateConnection
} from '@/assets/cad-symbols/src/cadSymbolLibrary'
```

## 设备库展示

```ts
const visibleDevices = deviceLibrary.filter(device =>
  device.name.includes(keyword) || device.category === selectedCategory
)
```

## 拖入画布转换图例

```ts
function onDropDeviceToCanvas(deviceId: string, x: number, y: number) {
  const device = deviceLibrary.find(item => item.id === deviceId)
  if (!device) throw new Error('设备不存在')

  const symbol = getCadSymbolByType(device.symbolType)
  if (!symbol) throw new Error('未找到对应CAD图例')

  canvas.addSvgSymbol({
    id: crypto.randomUUID(),
    x,
    y,
    width: symbol.defaultWidth,
    height: symbol.defaultHeight,
    svgPath: symbol.svgPath,
    meta: {
      deviceId: device.id,
      deviceName: device.name,
      category: device.category,
      symbolType: symbol.symbolType,
      ports: symbol.ports
    }
  })
}
```

## 连线校验

```ts
const result = validateConnection({
  fromSymbolType: from.meta.symbolType,
  fromPortType: fromPort.type,
  toSymbolType: to.meta.symbolType,
  toPortType: toPort.type,
  cableType: selectedCableType
})

if (!result.valid) {
  showError(result.message)
  return
}

createWire()
```
