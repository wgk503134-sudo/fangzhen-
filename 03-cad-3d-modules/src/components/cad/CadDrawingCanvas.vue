<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useCadStore, type DeviceEl, type ConnectionEl } from '@/stores/cad';
import { CONNECTION_TYPE_COLOR, CAD_DEVICE_CATALOG } from '@/data/cadDevices';
import { TOOL_MODEL_CATALOG } from '@/data/toolModels';
import {
  buildAllCadConnectionPaths,
  sceneHasCableTray,
} from '@/utils/cadCableTrayRouting';
import {
  buildConnectionDecor,
  buildConnectionDetail,
  buildDrawnLineDetail,
  type WirePanelInfo,
} from '@/utils/cadConnectionDecor';
import { legendInnerSvg, devicePortHotspots } from '@/utils/cadLegendSymbols';
import { getDeviceSymbolLayout } from '@/utils/cadLocalSymbolSvgContent';
import { dimensionSvg } from '@/utils/cadDimension';

const cad = useCadStore();
const svgRef = ref<SVGSVGElement | null>(null);
const drawing = ref(false);
const startPt = ref({ x: 0, y: 0 });
const currentPt = ref({ x: 0, y: 0 });
const dragActive = ref(false);
const dragLastPt = ref({ x: 0, y: 0 });

const emit = defineEmits<{
  action: [name: string, detail: string, ok?: boolean];
}>();

const previewLine = computed(() => {
  if (!drawing.value || cad.tool === 'select') return null;
  return { x1: startPt.value.x, y1: startPt.value.y, x2: currentPt.value.x, y2: currentPt.value.y };
});

function svgPoint(e: MouseEvent) {
  const svg = svgRef.value!;
  const pt = svg.createSVGPoint();
  pt.x = e.clientX;
  pt.y = e.clientY;
  const ctm = svg.getScreenCTM();
  if (!ctm) return { x: 0, y: 0 };
  const sp = pt.matrixTransform(ctm.inverse());
  return { x: Math.round(sp.x), y: Math.round(sp.y) };
}

function connDash(type: string) {
  if (type === 'power') return '8 4';
  if (type === 'coax') return '12 4 2 4';
  if (type === 'control') return '2 4';
  return 'none';
}

function resolveTemplateName(templateId: string) {
  const staticTpl = CAD_DEVICE_CATALOG.find((d) => d.id === templateId);
  if (staticTpl) return staticTpl.name;
  for (const tool of TOOL_MODEL_CATALOG) {
    if (tool.cadTemplate.id === templateId) return tool.cadTemplate.name;
  }
  return templateId;
}

function deviceSymbolLayout(el: DeviceEl) {
  return el.symbolType ? getDeviceSymbolLayout(el.symbolType) : null;
}

function deviceSymbolLayoutFor(el: (typeof cad.elements)[number]) {
  if (el.type !== 'device') return null;
  return deviceSymbolLayout(el);
}

const connectionPaths = computed(() => buildAllCadConnectionPaths(cad.elements));

const connectionViews = computed(() => {
  const views: Array<{
    connectionId: string;
    path: { x: number; y: number }[];
    color: string;
    dash: string;
    opacity: number;
    compliant: boolean;
  }> = [];

  for (const el of cad.visibleElements()) {
    if (el.type !== 'connection') continue;
    const conn = el as ConnectionEl;
    const path = connectionPaths.value.get(conn.id);
    if (!path || path.length < 2) continue;
    const from = cad.elements.find((e) => e.id === conn.fromId) as DeviceEl | undefined;
    const to = cad.elements.find((e) => e.id === conn.toId) as DeviceEl | undefined;
    if (!from || !to) continue;

    const color = CONNECTION_TYPE_COLOR[conn.connectionType];
    const decor = buildConnectionDecor(conn, path, color, connDash(conn.connectionType));
    if (!decor) continue;
    views.push({
      connectionId: decor.connectionId,
      path: decor.path,
      color: decor.color,
      dash: decor.dash,
      opacity: decor.opacity,
      compliant: decor.compliant,
    });
  }
  return views;
});

const selectedWireInfo = computed((): WirePanelInfo | null => {
  if (cad.tool !== 'select') return null;
  const wireIds = cad.selectedIds.filter((id) => {
    const el = cad.elements.find((e) => e.id === id);
    return el?.type === 'connection' || el?.type === 'line';
  });
  if (wireIds.length !== 1) return null;

  const el = cad.elements.find((e) => e.id === wireIds[0]);
  if (!el) return null;

  if (el.type === 'connection') {
    const conn = el as ConnectionEl;
    const from = cad.elements.find((e) => e.id === conn.fromId) as DeviceEl | undefined;
    const to = cad.elements.find((e) => e.id === conn.toId) as DeviceEl | undefined;
    if (!from || !to) return null;
    return buildConnectionDetail(from, to, conn);
  }

  if (el.type === 'line') {
    const layerName = cad.layers.find((l) => l.id === el.layerId)?.name ?? el.layerId;
    return buildDrawnLineDetail(el, layerName);
  }

  return null;
});

function pathToPolyline(points: { x: number; y: number }[]) {
  return points.map((p) => `${p.x},${p.y}`).join(' ');
}

function findPortAt(p: { x: number; y: number }): { deviceId: string; portType: string } | null {
  for (const el of cad.visibleElements()) {
    if (el.type !== 'device') continue;
    const dev = el as DeviceEl;
    for (const port of devicePortHotspots(dev.deviceType, dev.symbolType)) {
      const wx = dev.x + port.cx;
      const wy = dev.y + port.cy;
      if (Math.hypot(p.x - wx, p.y - wy) <= 8) {
        return { deviceId: dev.id, portType: port.portType };
      }
    }
  }
  return null;
}

function onMouseDown(e: MouseEvent) {
  const p = svgPoint(e);
  if (cad.tool === 'connect') {
    const portHit = findPortAt(p);
    if (portHit) {
      const result = cad.pickConnectPort(portHit.deviceId, portHit.portType);
      emit('action', '连线校验', result.message, result.ok);
      return;
    }
    cad.selectAt(p);
    const dev = cad.elements.find(
      (el) => cad.selectedIds.includes(el.id) && el.type === 'device',
    ) as DeviceEl | undefined;
    if (!dev) return;
    if (!cad.connectFromId) {
      cad.connectFromId = dev.id;
      emit('action', '连线', `已选起点：${dev.name}（可点端子圆点精确连线）`);
    } else if (cad.connectFromId !== dev.id) {
      const result = cad.addConnection(cad.connectFromId, dev.id);
      emit('action', '连线校验', result.message, result.ok);
      cad.connectFromId = null;
      cad.connectFromPort = null;
    }
    return;
  }
  if (cad.tool === 'select') {
    cad.selectAt(p, e.shiftKey);
    if (cad.selectionCanMove()) {
      dragActive.value = true;
      dragLastPt.value = p;
    }
    return;
  }
  if (cad.tool === 'delete') {
    cad.selectAt(p);
    cad.deleteSelected();
    emit('action', '删除', '已删除选中元素');
    return;
  }
  if (['line', 'rect', 'dimension'].includes(cad.tool)) {
    if (cad.isLayerLocked(cad.activeLayerId)) return;
    drawing.value = true;
    startPt.value = p;
    currentPt.value = p;
  }
}

function onMouseMove(e: MouseEvent) {
  const p = svgPoint(e);
  if (dragActive.value) {
    const dx = p.x - dragLastPt.value.x;
    const dy = p.y - dragLastPt.value.y;
    if (dx !== 0 || dy !== 0) {
      cad.moveSelected(dx, dy);
      dragLastPt.value = p;
    }
    return;
  }
  if (drawing.value) currentPt.value = p;
}

function onMouseUp() {
  if (dragActive.value) {
    dragActive.value = false;
    cad.touchPersist();
    return;
  }
  if (!drawing.value) return;
  drawing.value = false;
  const { x: x1, y: y1 } = startPt.value;
  const { x: x2, y: y2 } = currentPt.value;
  if (Math.hypot(x2 - x1, y2 - y1) < 4) return;

  if (cad.tool === 'line') {
    cad.addLine(x1, y1, x2, y2);
    emit('action', '绘制直线', `(${x1},${y1})→(${x2},${y2})`);
  } else if (cad.tool === 'rect') {
    cad.addRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
    emit('action', '绘制矩形', `宽${Math.abs(x2 - x1)}×高${Math.abs(y2 - y1)}`);
  } else if (cad.tool === 'dimension') {
    cad.addDimension(x1, y1, x2, y2);
    emit('action', '尺寸标注', `已添加标注`);
  }
}

function onDrop(e: DragEvent) {
  e.preventDefault();
  const id = e.dataTransfer?.getData('deviceId');
  if (!id) return;
  const p = svgPoint(e as unknown as MouseEvent);
  cad.addDevice(id, p.x - 24, p.y - 24);
  emit('action', '添加设备', `${resolveTemplateName(id)} → 标准工程图例`);
}

function onDragOver(e: DragEvent) {
  e.preventDefault();
}

onMounted(() => {
  cad.initFrame();
  window.addEventListener('mouseup', onMouseUp);
});

onUnmounted(() => {
  window.removeEventListener('mouseup', onMouseUp);
});

defineExpose({ svgRef });
</script>

<template>
  <div class="canvas-wrap">
    <div v-if="cad.tool === 'select' && !selectedWireInfo" class="select-hint">
      选择：点击设备间连线或手绘直线查看详情，可拖拽移动
    </div>
    <div v-if="cad.tool === 'connect'" class="connect-hint">
      连线：点击设备或端子圆点完成连接 · 走线自动分层
      <span v-if="sceneHasCableTray(cad.elements)"> · 已检测到线槽，将沿桥架分层归置</span>
    </div>
    <div v-if="selectedWireInfo" class="conn-info-panel">
      <div class="conn-info-head">
        <span class="conn-info-dot" :style="{ background: selectedWireInfo.color }" />
        <span class="conn-info-title">{{ selectedWireInfo.panelTitle }}</span>
      </div>

      <template v-if="selectedWireInfo.wireKind === 'device-connection'">
        <div class="conn-info-route">
          <span class="device-name">{{ selectedWireInfo.fromName }}</span>
          <span class="arrow">→</span>
          <span class="device-name">{{ selectedWireInfo.toName }}</span>
        </div>
        <dl class="conn-info-meta">
          <div class="row">
            <dt>起点端子</dt>
            <dd>{{ selectedWireInfo.fromPort }}</dd>
          </div>
          <div class="row">
            <dt>终点端子</dt>
            <dd>{{ selectedWireInfo.toPort }}</dd>
          </div>
          <div class="row">
            <dt>连线类型</dt>
            <dd>{{ selectedWireInfo.connectionTypeLabel }}</dd>
          </div>
          <div class="row">
            <dt>走线方式</dt>
            <dd>{{ selectedWireInfo.pathModeLabel }}</dd>
          </div>
          <div class="row">
            <dt>校验状态</dt>
            <dd :class="{ ok: selectedWireInfo.compliant, warn: !selectedWireInfo.compliant }">
              {{ selectedWireInfo.statusText }}
            </dd>
          </div>
        </dl>
      </template>

      <template v-else>
        <dl class="conn-info-meta">
          <div class="row">
            <dt>长度</dt>
            <dd>{{ selectedWireInfo.lengthLabel }}</dd>
          </div>
          <div class="row">
            <dt>起点</dt>
            <dd>{{ selectedWireInfo.startLabel }}</dd>
          </div>
          <div class="row">
            <dt>终点</dt>
            <dd>{{ selectedWireInfo.endLabel }}</dd>
          </div>
          <div class="row">
            <dt>所属图层</dt>
            <dd>{{ selectedWireInfo.layerName }}</dd>
          </div>
        </dl>
      </template>
    </div>
    <svg
      ref="svgRef"
      class="cad-svg"
      :class="{
        'tool-select': cad.tool === 'select' && !dragActive,
        'tool-select-dragging': cad.tool === 'select' && dragActive,
      }"
      viewBox="0 0 800 540"
      @mousedown="onMouseDown"
      @mousemove="onMouseMove"
      @drop="onDrop"
      @dragover="onDragOver"
    >
      <defs>
        <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#e0e0e0" stroke-width="0.5" />
        </pattern>
      </defs>
      <rect width="800" height="540" fill="#ffffff" />
      <rect width="800" height="540" fill="url(#grid)" />

      <g
        v-for="view in connectionViews"
        :key="view.connectionId"
        class="conn-wire"
        :class="{
          selected: cad.selectedIds.includes(view.connectionId),
          selectable: cad.tool === 'select',
        }"
      >
        <polyline
          v-if="cad.tool === 'select'"
          :points="pathToPolyline(view.path)"
          fill="none"
          stroke="transparent"
          stroke-width="14"
          class="conn-hit"
        />
        <polyline
          :points="pathToPolyline(view.path)"
          fill="none"
          :stroke="view.color"
          :stroke-dasharray="view.dash"
          stroke-width="2"
          :opacity="view.opacity"
          class="conn-visible"
        />
      </g>

      <template v-for="el in cad.visibleElements()" :key="el.id">
        <!-- 直线 -->
        <g
          v-if="el.type === 'line'"
          class="drawn-line"
          :class="{
            selected: cad.selectedIds.includes(el.id),
            selectable: cad.tool === 'select',
          }"
        >
          <line
            v-if="cad.tool === 'select'"
            :x1="el.x1" :y1="el.y1" :x2="el.x2" :y2="el.y2"
            stroke="transparent"
            stroke-width="14"
            class="wire-hit"
          />
          <line
            :x1="el.x1" :y1="el.y1" :x2="el.x2" :y2="el.y2"
            stroke="#90caf9" stroke-width="2"
            class="line-visible"
          />
        </g>

        <!-- 矩形 -->
        <rect
          v-if="el.type === 'rect'"
          :x="el.x" :y="el.y" :width="el.width" :height="el.height"
          fill="none"
          :stroke="el.layerId === 'layer-frame' ? '#546e7a' : '#4fc3f7'"
          :stroke-width="el.layerId === 'layer-frame' ? 2 : 1.5"
          :class="{ selected: cad.selectedIds.includes(el.id) }"
        />

        <!-- 标注 -->
        <g
          v-if="el.type === 'dimension'"
          :class="{ selected: cad.selectedIds.includes(el.id) }"
          v-html="dimensionSvg(el.x1, el.y1, el.x2, el.y2, el.text)"
        />

        <!-- 设备工程图例 -->
        <g
          v-if="el.type === 'device'"
          :transform="`translate(${el.x}, ${el.y})`"
          :class="{ selected: cad.selectedIds.includes(el.id), 'is-connecting': cad.connectFromId === el.id }"
        >
          <image
            v-if="deviceSymbolLayoutFor(el)"
            :href="deviceSymbolLayoutFor(el)!.url"
            :x="deviceSymbolLayoutFor(el)!.x"
            :y="deviceSymbolLayoutFor(el)!.y"
            :width="deviceSymbolLayoutFor(el)!.w"
            :height="deviceSymbolLayoutFor(el)!.h"
            preserveAspectRatio="xMidYMid meet"
          />
          <g v-else v-html="legendInnerSvg(el.legendStyle, el.deviceType)" />
          <template v-if="cad.tool === 'connect'">
            <g v-for="port in devicePortHotspots(el.deviceType, el.symbolType)" :key="port.portType + port.cx">
              <circle
                :cx="port.cx"
                :cy="port.cy"
                r="5"
                fill="#66bb6a"
                stroke="#1b5e20"
                stroke-width="1"
                class="port-hit"
              />
              <title>{{ port.label }} ({{ port.portType }})</title>
            </g>
          </template>
          <text x="24" y="56" fill="#546e7a" font-size="8" text-anchor="middle">{{ el.name }}</text>
        </g>
      </template>

      <!-- 预览 -->
      <line
        v-if="previewLine && cad.tool === 'line'"
        :x1="previewLine.x1" :y1="previewLine.y1"
        :x2="previewLine.x2" :y2="previewLine.y2"
        stroke="#4fc3f7" stroke-width="1" stroke-dasharray="4 2" opacity="0.6"
      />
      <rect
        v-if="previewLine && cad.tool === 'rect'"
        :x="Math.min(previewLine.x1, previewLine.x2)"
        :y="Math.min(previewLine.y1, previewLine.y2)"
        :width="Math.abs(previewLine.x2 - previewLine.x1)"
        :height="Math.abs(previewLine.y2 - previewLine.y1)"
        fill="rgba(79,195,247,0.1)" stroke="#4fc3f7" stroke-dasharray="4 2"
      />
    </svg>
  </div>
</template>

<style scoped lang="scss">
.canvas-wrap {
  flex: 1;
  overflow: auto;
  background: #ffffff;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  position: relative;
}

.select-hint {
  position: absolute;
  top: 8px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 2;
  padding: 6px 12px;
  font-size: 12px;
  color: #546e7a;
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid #cfd8dc;
  border-radius: 6px;
  pointer-events: none;
  white-space: nowrap;
}

.connect-hint {
  position: absolute;
  top: 8px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 2;
  padding: 6px 12px;
  font-size: 12px;
  color: #a5d6a7;
  background: rgba(8, 16, 24, 0.85);
  border: 1px solid #2e7d32;
  border-radius: 6px;
  pointer-events: none;
  white-space: nowrap;
}

.conn-info-panel {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 3;
  width: 240px;
  padding: 12px 14px;
  background: #ffffff;
  border: 1px solid #cfd8dc;
  border-radius: 8px;
  box-shadow: 0 4px 16px rgba(38, 50, 56, 0.12);
  pointer-events: none;
}

.conn-info-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}

.conn-info-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}

.conn-info-title {
  font-size: 13px;
  font-weight: 600;
  color: #263238;
}

.conn-info-route {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 10px;
  font-size: 12px;
  color: #37474f;
  line-height: 1.4;

  .device-name {
    font-weight: 500;
  }

  .arrow {
    color: #78909c;
    flex-shrink: 0;
  }
}

.conn-info-meta {
  margin: 0;

  .row {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    padding: 4px 0;
    font-size: 12px;
    border-top: 1px solid #eceff1;

    &:first-child {
      border-top: none;
    }
  }

  dt {
    margin: 0;
    color: #78909c;
    flex-shrink: 0;
  }

  dd {
    margin: 0;
    text-align: right;
    color: #37474f;

    &.ok {
      color: #2e7d32;
    }

    &.warn {
      color: #c62828;
    }
  }
}

.cad-svg {
  width: 100%;
  min-height: 540px;
  cursor: crosshair;
  user-select: none;
  display: block;
  background-color: #ffffff;

  &.tool-select {
    cursor: default;
  }

  &.tool-select-dragging {
    cursor: move;
  }
}

.conn-wire {
  pointer-events: none;

  &.selectable {
    pointer-events: all;

    .conn-hit {
      pointer-events: stroke;
      cursor: pointer;
    }
  }

  &.selected {
    .conn-visible {
      stroke-width: 3;
      filter: drop-shadow(0 0 4px #4fc3f7);
    }
  }
}

.drawn-line {
  pointer-events: none;

  &.selectable {
    pointer-events: all;

    .wire-hit {
      pointer-events: stroke;
      cursor: pointer;
    }
  }

  &.selected {
    .line-visible {
      stroke-width: 3;
      filter: drop-shadow(0 0 4px #4fc3f7);
    }
  }
}

.port-hit {
  cursor: pointer;
  pointer-events: all;
}

.selected {
  filter: drop-shadow(0 0 4px #4fc3f7);
}

.is-connecting {
  filter: drop-shadow(0 0 6px #66bb6a);
}
</style>
