<template>
  <section class="cad-canvas"
    @drop.prevent="$emit('dropDevice',$event)" @dragover.prevent
    @mousedown="onMouseDown" @mousemove="onMouseMove" @mouseup="onMouseUp"
    @wheel.prevent="onWheel"
    ref="canvasContainer">

    <!-- Pan/Zoom controls -->
    <div class="canvas-controls">
      <button class="ctrl-btn" @click="zoomIn" title="放大">+</button>
      <button class="ctrl-btn" @click="zoomOut" title="缩小">−</button>
      <button class="ctrl-btn" @click="zoomFit" title="适配">⊡</button>
      <span class="ctrl-zoom">{{ Math.round(zoom * 100) }}%</span>
    </div>

    <svg ref="svgCanvas" class="drawing-svg"
         :viewBox="`${panX} ${panY} ${svgW} ${svgH}`"
         xmlns="http://www.w3.org/2000/svg">
      <defs>
        <pattern id="cadGrid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#e2e5e9" stroke-width="0.5"/>
        </pattern>
        <pattern id="cadGridSmall" width="5" height="5" patternUnits="userSpaceOnUse">
          <path d="M 5 0 L 0 0 0 5" fill="none" stroke="#f0f1f3" stroke-width="0.3"/>
        </pattern>

        <!-- Selection glow filter -->
        <filter id="selGlow" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="0" stdDeviation="3" flood-color="#3b7ddd" flood-opacity="0.5"/>
        </filter>
      </defs>

      <!-- Grid layers -->
      <rect width="100%" height="100%" fill="url(#cadGridSmall)" />
      <rect width="100%" height="100%" fill="url(#cadGrid)" />

      <g :transform="`scale(${zoom})`">
        <!-- Lines / Rects / Dims -->
        <g v-for="obj in staticObjs" :key="obj.id" @mousedown.stop="$emit('objDown',$event,obj)" :class="{sel:obj.id===selId}">
          <line v-if="obj.type==='line'" :x1="obj.x1" :y1="obj.y1" :x2="obj.x2" :y2="obj.y2"
                :stroke="obj.stroke||'#333'" stroke-width="2" stroke-linecap="round"/>
          <rect v-if="obj.type==='rect'" :x="obj.x" :y="obj.y" :width="obj.w" :height="obj.h"
                :stroke="obj.stroke||'#3b7ddd'" stroke-width="2" fill="none" rx="2"/>
          <g v-if="obj.type==='dim'" :transform="'translate('+obj.x+','+obj.y+')'">
            <line x1="0" y1="0" :x2="obj.dx||60" y2="0" stroke="#888" stroke-width="1"/>
            <line x1="0" y1="-6" x2="0" y2="6" stroke="#888"/>
            <line :x1="obj.dx||60" y1="-6" :x2="obj.dx||60" y2="6" stroke="#888"/>
            <text x="0" y="-10" font-size="11" fill="#555" font-family="system-ui">{{ cleanDimText(obj.text) }}</text>
          </g>
        </g>

        <!-- Devices (node-style rendering) -->
        <g v-for="obj in devObjs" :key="'d-'+obj.id"
           :transform="'translate('+obj.x+','+obj.y+')'"
           @mousedown.stop="$emit('objDown',$event,obj)"
           :class="{sel:obj.id===selId}" style="cursor:move;">
          <g v-html="renderDeviceNode(obj)"></g>
        </g>

        <!-- Wires -->
        <g v-for="obj in wireObjs" :key="'w-'+obj.id"
           @mousedown.stop="$emit('objDown',$event,obj)"
           :class="{sel:obj.id===selId}">
          <line :x1="obj.x1" :y1="obj.y1" :x2="obj.x2" :y2="obj.y2"
                :stroke="wireColor(obj.wireType)" stroke-width="3" stroke-linecap="round"/>
          <rect :x="(obj.x1+obj.x2)/2-28" :y="(obj.y1+obj.y2)/2-11" width="56" height="22" rx="6"
                :fill="wireColor(obj.wireType)" opacity="0.15"/>
          <text :x="(obj.x1+obj.x2)/2" :y="(obj.y1+obj.y2)/2+5"
                :fill="wireColor(obj.wireType)" font-size="11" font-weight="700"
                text-anchor="middle">{{ (obj.wireType||'').toUpperCase() }}</text>
        </g>

        <!-- Drawing preview -->
        <line v-if="drawPrev" :x1="drawPrev.x1" :y1="drawPrev.y1" :x2="drawPrev.x2" :y2="drawPrev.y2"
              stroke="#999" stroke-width="1.5" stroke-dasharray="6,4"/>
      </g>
    </svg>

    <!-- Placeholder -->
    <div v-if="!objects.length&&!drawPrev" class="canvas-placeholder">
      <div class="ph-icon">📐</div>
      <p>设计画布</p>
      <span>从左侧设备库拖入设备，或使用绘图工具</span>
    </div>
  </section>
</template>

<script>
// ================================================================
// Device node SVG — scaled for clear visibility (min 56px, hit area 64px)
// ================================================================
const DEV_NODE_TEMPLATES = {
  camera: `<rect x="-30" y="-34" width="60" height="60" rx="10" fill="none" stroke="transparent" stroke-width="6" class="dev-hit"/>
    <circle cx="0" cy="-2" r="22" fill="#e8f2ff" stroke="#3b7ddd" stroke-width="3"/>
    <circle cx="0" cy="-4" r="7" fill="#3b7ddd"/>
    <rect x="-10" y="12" width="20" height="5" rx="2" fill="#2c5f8a"/>
    <line x1="16" y1="-1" x2="26" y2="-14" stroke="#3b7ddd" stroke-width="3" stroke-linecap="round"/>`,
  switch: `<rect x="-28" y="-14" width="56" height="40" rx="8" fill="#d5f5e3" stroke="#2ecc71" stroke-width="3"/>
    <rect x="-20" y="-7" width="8" height="14" rx="2" fill="#1e8449"/>
    <rect x="-10" y="-7" width="8" height="14" rx="2" fill="#1e8449"/>
    <rect x="0" y="-7" width="8" height="14" rx="2" fill="#f39c12"/>
    <rect x="12" y="-7" width="8" height="14" rx="2" fill="#27ae60"/>
    <rect x="-34" y="-34" width="68" height="68" rx="14" fill="none" stroke="transparent" stroke-width="6" class="dev-hit"/>`,
  access: `<rect x="-24" y="-24" width="48" height="48" rx="10" fill="#fef3e2" stroke="#e67e22" stroke-width="3"/>
    <rect x="-14" y="-7" width="28" height="18" rx="3" fill="#fff" stroke="#e67e22" stroke-width="1.5"/>
    <circle cx="0" cy="2" r="5" fill="#e67e22"/>
    <rect x="-34" y="-34" width="68" height="68" rx="14" fill="none" stroke="transparent" stroke-width="6" class="dev-hit"/>`,
  detector: `<circle cx="0" cy="0" r="20" fill="#fdedec" stroke="#e74c3c" stroke-width="3"/>
    <circle cx="0" cy="0" r="6" fill="#e74c3c"/>
    <line x1="0" y1="-20" x2="0" y2="-30" stroke="#c0392b" stroke-width="2.5" stroke-linecap="round"/>
    <rect x="-10" y="-34" width="20" height="7" rx="3" fill="#888"/>
    <rect x="-34" y="-38" width="68" height="68" rx="14" fill="none" stroke="transparent" stroke-width="6" class="dev-hit"/>`,
  alarm: `<rect x="-26" y="-20" width="52" height="40" rx="10" fill="#f4ecf7" stroke="#8e44ad" stroke-width="3"/>
    <rect x="-16" y="-7" width="32" height="10" rx="2" fill="#fff"/>
    <circle cx="-10" cy="10" r="4" fill="#27ae60"/>
    <circle cx="0" cy="10" r="4" fill="#f39c12"/>
    <circle cx="10" cy="10" r="4" fill="#e74c3c"/>
    <rect x="-34" y="-34" width="68" height="68" rx="14" fill="none" stroke="transparent" stroke-width="6" class="dev-hit"/>`
}

function cleanDimText(t) {
  if (!t) return ''; let s = String(t).trim()
  s = s.replace(/\s*mm\s*$/i,'').replace(/\s*mm\s*$/i,''); return s + ' mm'
}

export default {
  name: 'CadCanvas',
  props: {
    objects: Array, selId: String, drawPrev: Object,
    activeTool: String, cableTypes: Array,
    zoom: { type: Number, default: 1 },
    panX: { type: Number, default: 0 },
    panY: { type: Number, default: 0 }
  },
  emits: ['objDown','canvasDown','canvasMove','canvasUp','dropDevice','updateZoom'],
  computed: {
    staticObjs() { return this.objects.filter(o => o.type==='line'||o.type==='rect'||o.type==='dim') },
    devObjs() { return this.objects.filter(o => o.type==='device') },
    wireObjs() { return this.objects.filter(o => o.type==='wire') },
    svgW() { return 2000 / this.zoom },
    svgH() { return 1400 / this.zoom }
  },
  methods: {
    cleanDimText,
    wireColor(k) { const c = this.cableTypes.find(ct => ct.key===k); return c ? c.color : '#666' },
    renderDeviceNode(obj) {
      const base = DEV_NODE_TEMPLATES[obj.deviceType] || `<rect x="-24" y="-24" width="48" height="48" rx="8" fill="#f0f2f5" stroke="#888" stroke-width="2.5"/><rect x="-34" y="-34" width="68" height="68" rx="14" fill="none" stroke="transparent" stroke-width="6" class="dev-hit"/><text x="0" y="4" text-anchor="middle" font-size="12" fill="#555">?</text>`
      const hl = obj.id === this.selId
        ? `<rect x="-36" y="-42" width="72" height="78" rx="12" fill="none" stroke="#3b7ddd" stroke-width="3" stroke-dasharray="8,4" filter="url(#selGlow)"/>`
        : ''
      return `<g>${hl}${base}<text x="0" y="42" text-anchor="middle" font-size="13" font-weight="700" fill="#2c3e50" font-family="system-ui, sans-serif">${obj.label||''}</text></g>`
    },

    getPos(e) {
      const svg = this.$refs.svgCanvas
      if (!svg) return { x: e.offsetX, y: e.offsetY }
      const pt = svg.createSVGPoint()
      pt.x = e.clientX; pt.y = e.clientY
      const ctm = svg.getScreenCTM()
      if (!ctm) return { x: e.offsetX, y: e.offsetY }
      const sp = pt.matrixTransform(ctm.inverse())
      return { x: sp.x, y: sp.y }
    },

    onMouseDown(e) {
      if (this.activeTool === 'select' || this.activeTool === 'wire') {
        this.$emit('canvasDown', e); return
      }
      const p = this.getPos(e)
      this.$emit('canvasDown', { ...e, canvasX: p.x, canvasY: p.y, tool: this.activeTool })
    },
    onMouseMove(e) {
      this.$emit('canvasMove', e)
    },
    onMouseUp(e) {
      this.$emit('canvasUp', e)
    },

    onWheel(e) {
      const delta = e.deltaY > 0 ? 0.9 : 1.1
      const newZoom = Math.max(0.1, Math.min(3, this.zoom * delta))
      this.$emit('updateZoom', { zoom: newZoom, panX: this.panX, panY: this.panY })
    },

    zoomIn() { this.$emit('updateZoom', { zoom: Math.min(3, this.zoom * 1.2), panX: this.panX, panY: this.panY }) },
    zoomOut() { this.$emit('updateZoom', { zoom: Math.max(0.1, this.zoom * 0.833), panX: this.panX, panY: this.panY }) },
    zoomFit() { this.$emit('updateZoom', { zoom: 1, panX: 0, panY: 0 }) }
  }
}
</script>

<style scoped>
.cad-canvas {
  flex: 1; position: relative; overflow: hidden;
  background: #f5f6f8; cursor: crosshair;
}
.drawing-svg {
  width: 100%; height: 100%; position: absolute; top: 0; left: 0;
}

/* Canvas controls */
.canvas-controls {
  position: absolute; bottom: 12px; left: 12px; z-index: 10;
  display: flex; gap: 3px; align-items: center;
  background: #fff; border: 1px solid #dce0e4; border-radius: 6px;
  padding: 4px; box-shadow: 0 2px 8px rgba(0,0,0,0.08);
}
.ctrl-btn {
  width: 28px; height: 28px; border: none; border-radius: 4px;
  background: #f5f6f8; cursor: pointer; font-size: 16px; font-weight: 700;
  color: #555; display: flex; align-items: center; justify-content: center;
}
.ctrl-btn:hover { background: #e8ecf2; }
.ctrl-zoom {
  font-size: 11px; color: #888; min-width: 40px; text-align: center; font-weight: 600;
}

/* Placeholder */
.canvas-placeholder {
  position: absolute; top: 50%; left: 50%; transform: translate(-50%,-50%);
  text-align: center; color: #ccd; pointer-events: none;
}
.ph-icon { font-size: 48px; margin-bottom: 8px; }
.canvas-placeholder p { font-size: 20px; font-weight: 700; color: #bbb; margin: 0 0 4px; }
.canvas-placeholder span { font-size: 13px; color: #ccc; }

/* Selection highlight */
:deep(.sel line), :deep(.sel rect) { stroke-width: 3; }

/* Device nodes rotate pulse on hover */
:deep(g[cursor="move"]:hover > g > rect:first-child) {
  filter: drop-shadow(0 2px 4px rgba(0,0,0,0.10));
}
</style>
