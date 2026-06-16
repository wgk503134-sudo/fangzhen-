<template>
  <aside class="cad-right">
    <!-- Properties -->
    <div class="panel-section">
      <h4>属性</h4>
      <div v-if="selObj" class="prop-content">
        <div class="prop-header">
          <span class="ph-icon">{{ typeIcon(selObj.type) }}</span>
          <div>
            <span class="ph-type">{{ typeLabel(selObj.type) }}</span>
            <span class="ph-layer">{{ layerName }}</span>
          </div>
        </div>

        <!-- Device properties -->
        <template v-if="selObj.type==='device'">
          <div class="prop-field"><label>设备名称</label><span>{{ selObj.label }}</span></div>
          <div class="prop-field"><label>设备类型</label><span>{{ selObj.deviceType }}</span></div>
          <div class="prop-field"><label>接口数量</label><span>{{ selObj.ports?.length||0 }}</span></div>
          <div class="prop-field"><label>坐标</label><span>({{ Math.round(selObj.x) }}, {{ Math.round(selObj.y) }})</span></div>
        </template>

        <!-- Wire properties -->
        <template v-if="selObj.type==='wire'">
          <div class="prop-field"><label>线缆类型</label><span :style="{color:wireColor(selObj.wireType),fontWeight:'700'}">{{ (selObj.wireType||'').toUpperCase() }}</span></div>
          <div class="prop-field"><label>源端口</label><span class="mono">{{ selObj.srcPort||'-' }}</span></div>
          <div class="prop-field"><label>目标端口</label><span class="mono">{{ selObj.tgtPort||'-' }}</span></div>
          <div class="prop-field"><label>合规</label><span :class="selObj.valid?'ok':'fail'">{{ selObj.valid?'✅ 合规':'❌ 违规' }}</span></div>
        </template>

        <!-- Line properties -->
        <template v-if="selObj.type==='line'">
          <div class="prop-field"><label>类型</label><span>直线</span></div>
          <div class="prop-field"><label>长度</label><span>{{ Math.round(Math.sqrt((selObj.x2-selObj.x1)**2+(selObj.y2-selObj.y1)**2)) }} px</span></div>
        </template>

        <!-- Rect properties -->
        <template v-if="selObj.type==='rect'">
          <div class="prop-field"><label>尺寸</label><span>{{ selObj.w }} × {{ selObj.h }}</span></div>
        </template>

        <!-- Dim properties -->
        <template v-if="selObj.type==='dim'">
          <div class="prop-field"><label>标注值</label><span>{{ cleanDimText(selObj.text) }}</span></div>
        </template>

        <div class="prop-field"><label>图层</label><span>{{ layerName }}</span></div>
        <div class="prop-field"><label>对象 ID</label><span class="mono">{{ selObj.id }}</span></div>
      </div>
      <div v-else class="prop-empty">
        <span class="pe-icon">👆</span>
        <p>点击画布中的对象<br/>查看属性</p>
      </div>
    </div>

    <!-- Output Status -->
    <div class="panel-section">
      <h4>输出状态</h4>
      <div class="status-list">
        <div class="status-row">
          <span class="st-label">CAD JSON</span>
          <span class="st-dot" :class="cadOk?'dot-ok':'dot-fail'"></span>
          <span>{{ cadOk?'已保存':'未保存' }}</span>
        </div>
        <div class="status-row">
          <span class="st-label">DXF</span>
          <span class="st-dot" :class="dxfOk?'dot-ok':'dot-fail'"></span>
          <span>{{ dxfOk?'已导出':'未导出' }}</span>
        </div>
        <div class="status-row">
          <span class="st-label">浏览器 PDF</span>
          <span class="st-dot" :class="bpdfOk?'dot-ok':'dot-warn'"></span>
          <span>{{ bpdfOk ? bpdfSz+' KB' : '未导出' }}</span>
        </div>
        <div v-if="bpdfTime" class="status-row" style="font-size:9px;color:#aaa;">
          <span>{{ bpdfTime }}</span>
        </div>
      </div>
    </div>

    <!-- Log -->
    <div class="panel-section log-section">
      <h4>操作日志 <button class="log-clear" @click="$emit('clearLog')">清空</button></h4>
      <div class="log-mini" ref="cadLog">
        <div v-for="(e,i) in (cadLog||[]).slice(0,80)" :key="i" class="log-line" :class="e.lvl">
          <span class="ll-dot" :class="'dot-'+e.lvl"></span>
          {{ e.msg }}
        </div>
      </div>
    </div>
  </aside>
</template>

<script>
function cleanDimText(t) {
  if (!t) return ''; let s = String(t).trim()
  s = s.replace(/\s*mm\s*$/i,'').replace(/\s*mm\s*$/i,''); return s + ' mm'
}

export default {
  name: 'CadRightPanel',
  props: {
    selObj: Object, cadOk: Boolean, dxfOk: Boolean, bpdfOk: Boolean,
    bpdfSz: Number, bpdfTime: String, cadLog: Array,
    cableTypes: Array, layers: Array
  },
  emits: ['clearLog'],
  methods: {
    cleanDimText,
    wireColor(k) { const c = (this.cableTypes||[]).find(ct => ct.key===k); return c ? c.color : '#666' },
    typeIcon(t) { const m={device:'📦',wire:'🔌',line:'📏',rect:'⬜',dim:'📐'}; return m[t]||'📌' },
    typeLabel(t) { const m={device:'设备',wire:'线缆',line:'直线',rect:'矩形',dim:'标注'}; return m[t]||t },
    layerName() {
      if (!this.selObj) return ''
      const l = (this.layers||[]).find(x => x.id === this.selObj.layer)
      return l ? l.name : (this.selObj.layer||'默认')
    }
  }
}
</script>

<style scoped>
.cad-right {
  width: 210px; min-width: 200px;
  background: #fafbfc; border-left: 1px solid #e2e5e9;
  display: flex; flex-direction: column; overflow-y: auto;
}
.panel-section { padding: 10px 12px; border-bottom: 1px solid #eef0f2; }
.panel-section h4 {
  font-size: 11px; color: #7f8c8d; margin: 0 0 10px;
  text-transform: uppercase; letter-spacing: 0.5px; font-weight: 700;
  display: flex; justify-content: space-between; align-items: center;
}

/* Properties */
.prop-content {}
.prop-header {
  display: flex; align-items: center; gap: 8px; padding: 6px 8px;
  background: #eef5ff; border-radius: 6px; margin-bottom: 10px;
}
.ph-icon { font-size: 20px; }
.ph-type { display: block; font-size: 13px; font-weight: 700; color: #2c3e50; }
.ph-layer { display: block; font-size: 10px; color: #888; }
.prop-field {
  display: flex; justify-content: space-between; align-items: center;
  padding: 5px 0; font-size: 11px; border-bottom: 1px solid #f5f6f8;
}
.prop-field label { color: #888; font-size: 10px; }
.prop-field span { color: #2c3e50; font-weight: 500; max-width: 120px; text-align: right; word-break: break-all; }
.mono { font-family: 'SF Mono','Consolas',monospace; font-size: 10px; }
.ok { color: #27ae60 !important; font-weight: 700; }
.fail { color: #e74c3c !important; font-weight: 700; }

.prop-empty { text-align: center; padding: 20px 0; color: #bbb; }
.pe-icon { font-size: 28px; display: block; margin-bottom: 6px; }
.prop-empty p { font-size: 11px; margin: 0; line-height: 1.4; }

/* Status */
.status-list { display: flex; flex-direction: column; gap: 4px; }
.status-row { display: flex; align-items: center; gap: 6px; font-size: 11px; color: #555; }
.st-label { min-width: 70px; font-size: 10px; color: #888; }
.st-dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
.dot-ok { background: #27ae60; } .dot-fail { background: #ccc; } .dot-warn { background: #f39c12; }

/* Log */
.log-section { flex: 1; display: flex; flex-direction: column; min-height: 0; }
.log-mini { flex: 1; overflow-y: auto; font-family: 'SF Mono','Consolas',monospace; font-size: 10px; max-height: 200px; }
.log-line { padding: 2px 0; display: flex; align-items: center; gap: 4px; color: #555; }
.log-line.info .ll-dot { background: #3b7ddd; }
.log-line.success .ll-dot { background: #27ae60; }
.log-line.error .ll-dot { background: #e74c3c; }
.log-line.warn .ll-dot { background: #f39c12; }
.ll-dot { width: 5px; height: 5px; border-radius: 50%; flex-shrink: 0; }
.log-clear { border: none; background: none; font-size: 9px; color: #bbb; cursor: pointer; }
.log-clear:hover { color: #e74c3c; }
</style>
