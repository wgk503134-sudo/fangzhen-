<template>
  <aside class="cad-left">
    <!-- Tools -->
    <div class="panel-section">
      <h4>绘图工具</h4>
      <div class="tool-grid">
        <button class="tool-btn" :class="{active:activeTool==='select'}" @click="$emit('setTool','select')" title="选择">&#x2B55;</button>
        <button class="tool-btn" :class="{active:activeTool==='line'}" @click="$emit('setTool','line')" title="直线">&#x2571;</button>
        <button class="tool-btn" :class="{active:activeTool==='rect'}" @click="$emit('setTool','rect')" title="矩形">&#x25AD;</button>
        <button class="tool-btn" :class="{active:activeTool==='dim'}" @click="$emit('setTool','dim')" title="标注">&#x2194;</button>
        <button class="tool-btn" :class="{active:activeTool==='wire'}" @click="$emit('setTool','wire')" title="连线">&#x1F4E1;</button>
        <button class="tool-btn" @click="$emit('copySelected')" title="复制">&#x2398;</button>
        <button class="tool-btn" @click="$emit('deleteSelected')" title="删除">&#x2716;</button>
        <button class="tool-btn" @click="$emit('clearCanvas')" title="清空">&#x1F5D1;</button>
      </div>
    </div>

    <!-- Wire legend -->
    <div class="panel-section" v-if="cableTypes.length">
      <h4>线型图例</h4>
      <div class="legend-list">
        <div v-for="ct in cableTypes" :key="ct.key" class="legend-item">
          <svg width="36" height="10"><line x1="0" y1="5" x2="36" y2="5" :stroke="ct.color" stroke-width="3" stroke-linecap="round"/></svg>
          <span :style="{color:ct.color,fontSize:'10px',fontWeight:'700'}">{{ ct.label }}</span>
          <span style="font-size:9px;color:#888;">{{ ct.labelZh }}</span>
        </div>
      </div>
    </div>

    <!-- Layers -->
    <div class="panel-section">
      <h4>图层</h4>
      <div class="layer-list">
        <div v-for="l in layers" :key="l.id" class="layer-row" :class="{active:currentLayer===l.id}">
          <span class="layer-dot" :style="{background:l.visible?(l.locked?'#e67e22':'#27ae60'):'#ccc'}"></span>
          <span class="layer-name" @click="$emit('setLayer',l.id)">{{ l.name }}</span>
          <button class="layer-btn" @click="$emit('toggleLayerVis',l.id)">{{ l.visible?'👁':'─' }}</button>
          <button class="layer-btn" @click="$emit('toggleLayerLock',l.id)">{{ l.locked?'🔒':'🔓' }}</button>
        </div>
      </div>
      <button class="btn-sm" @click="$emit('addLayer')" style="margin-top:4px;">+ 新建图层</button>
    </div>

    <!-- Device library -->
    <div class="panel-section dev-lib-section">
      <h4>设备库 <span style="font-size:9px;color:#888;">({{ deviceTypes.length }} 类)</span></h4>
      <input class="search-input" v-model="searchText" @input="$emit('update:devSearch',$event.target.value)" placeholder="搜索设备..." />
      <select class="search-input" style="margin-top:2px;" :value="devFilter" @change="$emit('update:devFilter',$event.target.value)">
        <option value="">全部类型</option>
        <option v-for="dt in deviceTypes" :key="dt.key" :value="dt.key">{{ dt.labelZh }}</option>
      </select>
      <div class="device-grid">
        <div v-for="d in filteredDevices" :key="d.key" class="device-card"
             :class="{ 'has-ports': d.ports && d.ports.length > 0 }"
             :style="{ '--card-accent': deviceCardColor(d.key) }"
             draggable="true"
             @dragstart="$emit('dragDevice',$event,d)"
             @click="$emit('quickAddDevice',d)">
          <div class="dc-icon-wrapper">
            <span class="dc-icon" v-html="d.icon||deviceFallbackIcon(d.key)"></span>
          </div>
          <div class="dc-info">
            <span class="dc-name">{{ d.labelZh }}</span>
            <span class="dc-meta">{{ d.ports?.length||0 }} 接口 · {{ (d.cableTypes||[]).join(',') || '无' }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Rule management -->
    <div class="panel-section">
      <h4>规则管理</h4>
      <div v-if="ruleActive" class="rule-status">
        <div class="rs-row"><span class="rs-label">{{ ruleData.name }}</span><span class="rs-ver">v{{ ruleData.version }}</span></div>
        <div class="rs-stats">{{ deviceTypes.length }} 设备 · {{ cableTypes.length }} 线缆 · {{ ruleData.connectionRules?.length||0 }} 规则</div>
      </div>
      <div v-else style="font-size:10px;color:#e74c3c;margin-bottom:4px;">未启用规则文件</div>
      <div style="display:flex;flex-direction:column;gap:3px;margin-top:4px;">
        <button class="btn-xs primary" @click="$emit('openRuleEditor')">规则配置 (可视化)</button>
        <button class="btn-xs" @click="$emit('triggerRuleUpload')">导入规则 JSON</button>
        <button class="btn-xs" @click="$emit('validateCurrentRule')">校验当前规则</button>
        <button class="btn-xs" @click="$emit('resetDefault')">恢复默认</button>
      </div>
    </div>
  </aside>
</template>

<script>
export default {
  name: 'CadLeftLibrary',
  props: {
    activeTool: String,
    cableTypes: Array,
    layers: Array,
    currentLayer: String,
    deviceTypes: Array,
    devSearch: String,
    devFilter: String,
    ruleActive: Boolean,
    ruleData: Object
  },
  emits: ['setTool','copySelected','deleteSelected','clearCanvas','setLayer','toggleLayerVis','toggleLayerLock','addLayer','dragDevice','quickAddDevice','openRuleEditor','triggerRuleUpload','validateCurrentRule','resetDefault','update:devSearch','update:devFilter'],
  data() { return { searchText: this.devSearch || '' } },
  computed: {
    filteredDevices() {
      const s = (this.devSearch||'').toLowerCase()
      const f = this.devFilter || ''
      return this.deviceTypes.filter(d => {
        if (s && !d.labelZh.toLowerCase().includes(s) && !(d.label||'').toLowerCase().includes(s)) return false
        if (f && d.key !== f) return false
        return true
      })
    }
  },
  methods: {
    deviceCardColor(key) {
      const colors = { camera:'#3b7ddd', switch:'#2ecc71', access:'#e67e22', detector:'#e74c3c', alarm:'#8e44ad' }
      return colors[key] || '#3b7ddd'
    },
    deviceFallbackIcon(key) {
      const icons = { camera:'📷', switch:'🔌', access:'🚪', detector:'🎯', alarm:'🚨' }
      return icons[key] || '📦'
    }
  }
}
</script>

<style scoped>
.cad-left {
  width: 220px; min-width: 220px;
  background: #fafbfc; border-right: 1px solid #e2e5e9;
  display: flex; flex-direction: column; overflow-y: auto;
}
.panel-section { padding: 10px 12px; border-bottom: 1px solid #eef0f2; }
.panel-section h4 { font-size: 11px; color: #7f8c8d; margin: 0 0 8px; text-transform: uppercase; letter-spacing: 0.5px; font-weight: 700; }
.tool-grid { display: grid; grid-template-columns: repeat(4,1fr); gap: 4px; }
.tool-btn {
  width: 36px; height: 34px; border: 1px solid #dce0e4; border-radius: 6px;
  background: #fff; cursor: pointer; font-size: 15px; display: flex;
  align-items: center; justify-content: center; color: #555; transition: all 0.12s;
}
.tool-btn:hover { border-color: #3b7ddd; background: #eef5ff; }
.tool-btn.active { border-color: #3b7ddd; background: #dce8ff; color: #3b7ddd; box-shadow: 0 0 0 1px #3b7ddd; }
.legend-list { display: flex; flex-direction: column; gap: 4px; }
.legend-item { display: flex; align-items: center; gap: 6px; padding: 2px 0; }
.layer-list { display: flex; flex-direction: column; gap: 2px; }
.layer-row { display: flex; align-items: center; gap: 6px; padding: 4px 6px; border-radius: 4px; transition: background 0.1s; }
.layer-row:hover { background: #eef1f5; }
.layer-row.active { background: #dce8ff; }
.layer-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
.layer-name { flex: 1; font-size: 12px; cursor: pointer; color: #2c3e50; }
.layer-btn { border: none; background: none; cursor: pointer; font-size: 12px; padding: 1px 3px; opacity: 0.6; }
.layer-btn:hover { opacity: 1; }
.search-input { width: 100%; padding: 5px 8px; border: 1px solid #dce0e4; border-radius: 4px; font-size: 11px; box-sizing: border-box; }
.search-input:focus { outline: none; border-color: #3b7ddd; }

/* Device Grid */
.dev-lib-section { padding-bottom: 6px; }
.device-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px; max-height: 280px; overflow-y: auto; padding: 2px 0; }
.device-card {
  display: flex; flex-direction: column; align-items: center; gap: 2px;
  padding: 8px 4px 6px; border: 1px solid #e8ecf2; border-radius: 8px;
  background: #fff; cursor: grab; transition: all 0.12s; text-align: center;
}
.device-card:hover { border-color: var(--card-accent,#3b7ddd); box-shadow: 0 2px 8px rgba(0,0,0,0.06); transform: translateY(-1px); }
.device-card:active { cursor: grabbing; }
.dc-icon-wrapper {
  width: 40px; height: 40px; border-radius: 10px; display: flex;
  align-items: center; justify-content: center;
  background: color-mix(in srgb, var(--card-accent,#3b7ddd) 12%, transparent);
  margin-bottom: 2px;
}
.dc-icon { font-size: 20px; line-height: 1; }
.dc-info { display: flex; flex-direction: column; align-items: center; }
.dc-name { font-size: 10px; font-weight: 700; color: #2c3e50; line-height: 1.2; max-width: 60px; word-break: keep-all; }
.dc-meta { font-size: 8px; color: #999; line-height: 1.1; }

/* Rule status */
.rule-status { background: #eef5ff; padding: 6px 8px; border-radius: 4px; margin-bottom: 4px; }
.rs-row { display: flex; justify-content: space-between; align-items: center; }
.rs-label { font-size: 11px; font-weight: 700; color: #3b7ddd; }
.rs-ver { font-size: 10px; color: #888; }
.rs-stats { font-size: 9px; color: #888; margin-top: 2px; }

.btn-sm { padding: 4px 10px; font-size: 11px; border: 1px solid #dce0e4; border-radius: 4px; background: #fff; cursor: pointer; width: 100%; }
.btn-sm:hover { background: #eef1f5; }
.btn-xs { padding: 3px 8px; font-size: 10px; border: 1px solid #dce0e4; border-radius: 4px; background: #fff; cursor: pointer; width: 100%; text-align: center; }
.btn-xs:hover { background: #eef5ff; border-color: #3b7ddd; }
.btn-xs.primary { background: #eef5ff; color: #3b7ddd; font-weight: 700; border-color: #3b7ddd; }
.btn-xs.primary:hover { background: #dce8ff; }
</style>
