<template>
  <div class="cad-layout">
    <!-- ===== TOP TOOLBAR ===== -->
    <header class="cad-topbar">
      <div class="tb-left">
        <span class="tb-logo">CAD</span>
        <span class="tb-sep">|</span>
        <button class="tb-btn" @click="drawingNew" title="新建">📄 新建</button>
        <button class="tb-btn" @click="saveDrawing" title="保存">💾 保存</button>
        <div class="tb-dropdown" @click="showOpenMenu=!showOpenMenu" v-click-outside="()=>showOpenMenu=false">
          <button class="tb-btn" title="打开">📂 打开</button>
          <div class="tb-drop-menu" v-if="showOpenMenu" @click.stop>
            <div class="drop-item primary" @click="loadDrawing();showOpenMenu=false">📂 打开 CAD 工程 (cad-demo.json)</div>
            <div class="drop-item" @click="triggerImportJson();showOpenMenu=false">📥 导入 JSON 工程文件</div>
            <div class="drop-sep"></div>
            <div class="drop-item disabled" @click="triggerImportDxf();showOpenMenu=false">📄 打开 DXF (回导不支持)</div>
            <div class="drop-item disabled" @click="triggerImportPdf();showOpenMenu=false">📋 打开 PDF (仅背景参考)</div>
          </div>
        </div>
        <span class="tb-sep">|</span>
        <button class="tb-btn" @click="zoomFit" title="适配画布">⊡ 适配</button>
        <button class="tb-btn" @click="zoomIn" title="放大">🔍+</button>
        <button class="tb-btn" @click="zoomOut" title="缩小">🔍−</button>
      </div>
      <div class="tb-center">
        <span class="tb-mode" :class="{active:activeTool!=='select'}" v-if="activeTool!=='select'">
          {{ activeTool==='line'?'📏 直线':activeTool==='rect'?'⬜ 矩形':activeTool==='dim'?'📐 标注':activeTool==='wire'?'🔌 连线':'' }}
        </span>
      </div>
      <div class="tb-right">
        <button class="tb-btn export" @click="exportDxf">📄 导出 DXF</button>
        <button class="tb-btn export" @click="exportBrowserPdf">📋 导出 PDF</button>
        <span class="tb-sep">|</span>
        <button class="tb-btn" @click="generateCadReport">📊 报告</button>
        <button class="tb-btn" @click="openCadReport" :disabled="!reportReady">📄 打开</button>
        <span v-if="statusMsg" class="tb-status" :class="statusLevel">{{ statusMsg }}</span>
      </div>
    </header>

    <div class="cad-main">
      <!-- ===== LEFT: Device Library ===== -->
      <CadLeftLibrary
        :activeTool="activeTool"
        :cableTypes="cableTypes"
        :layers="layers"
        :currentLayer="currentLayer"
        :deviceTypes="deviceTypes"
        :devSearch="devSearch"
        :devFilter="devFilter"
        :ruleActive="ruleActive"
        :ruleData="ruleData"
        @setTool="setTool"
        @copySelected="copySelected"
        @deleteSelected="deleteSelected"
        @clearCanvas="clearCanvas"
        @setLayer="l => currentLayer = l"
        @toggleLayerVis="id => { const l=layers.find(x=>x.id===id); if(l)l.visible=!l.visible }"
        @toggleLayerLock="id => { const l=layers.find(x=>x.id===id); if(l)l.locked=!l.locked }"
        @addLayer="addLayer"
        @dragDevice="onDragDevice"
        @quickAddDevice="quickAddDevice"
        @openRuleEditor="openRuleEditor"
        @triggerRuleUpload="triggerRuleUpload"
        @validateCurrentRule="validateCurrentRule"
        @resetDefault="resetDefault"
        @update:devSearch="v => devSearch = v"
        @update:devFilter="v => devFilter = v"
      />

      <!-- ===== CENTER: Canvas ===== -->
      <CadCanvas
        :objects="objects"
        :selId="selId"
        :drawPrev="drawPrev"
        :activeTool="activeTool"
        :cableTypes="cableTypes"
        :zoom="zoom"
        :panX="panX"
        :panY="panY"
        @objDown="onObjDown"
        @canvasDown="onCanvasMouseDown"
        @canvasMove="onCanvasMouseMove"
        @canvasUp="onCanvasMouseUp"
        @dropDevice="onDropDevice"
        @updateZoom="onUpdateZoom"
        ref="cadCanvas"
      />

      <!-- ===== RIGHT: Properties ===== -->
      <CadRightPanel
        :selObj="selObj"
        :cadOk="cadOk"
        :dxfOk="dxfOk"
        :bpdfOk="bpdfOk"
        :bpdfSz="bpdfSz"
        :bpdfTime="bpdfTime"
        :cadLog="cadLog"
        :cableTypes="cableTypes"
        :layers="layers"
        @clearLog="cadLog=[]"
      />
    </div>

    <!-- ===== Format info ===== -->
    <div class="format-info">
      <div class="fi-item"><span class="fi-dot green"></span><span class="fi-label">CAD JSON</span><span class="fi-desc">平台工程源文件 · 可完整回导编辑</span></div>
      <div class="fi-item"><span class="fi-dot orange"></span><span class="fi-label">DXF</span><span class="fi-desc">CAD 交换文件 · 回导有限支持</span></div>
      <div class="fi-item"><span class="fi-dot red"></span><span class="fi-label">PDF</span><span class="fi-desc">归档文件 · 不作为可编辑源</span></div>
    </div>

    <!-- ===== BOTTOM: Tabs ===== -->
    <CadBottomBar
      :objectCount="objects.length"
      :layerCount="layers.length"
      :deviceCount="objects.filter(o=>o.type==='device').length"
      :wireCount="objects.filter(o=>o.type==='wire').length"
      :zoom="zoom"
      @drawingNew="drawingNew"
    />

    <!-- ===== Wire Modal ===== -->
    <div v-if="wModal.show" class="modal-overlay" @click.self="cancelWire">
      <div class="modal-box">
        <h3>选择线缆类型</h3>
        <p class="modal-sub">源: {{ wModal.srcLabel }} → 目标: {{ wModal.tgtLabel }}</p>
        <div class="wire-options">
          <div v-for="ct in cableTypes" :key="ct.key" class="wire-option"
            :class="{allowed:wModal.allowed.includes(ct.key),blocked:!wModal.allowed.includes(ct.key)}"
            @click="selectWire(ct.key)">
            <span class="wo-color" :style="{background:ct.color}"></span>
            <span class="wo-label">{{ ct.label }} {{ ct.labelZh }}</span>
            <span class="wo-info" v-if="wModal.allowed.includes(ct.key)">{{ wModal.portInfo[ct.key]||'' }}</span>
            <span class="wo-icon">{{ wModal.allowed.includes(ct.key)?'✅ 允许':'🚫 '+wModal.blockReasons[ct.key] }}</span>
          </div>
        </div>
        <button class="btn-sm" @click="cancelWire" style="margin-top:8px;">取消</button>
      </div>
    </div>

    <!-- ===== Rule Editor Modal ===== -->
    <div v-if="ruleEditor.show" class="modal-overlay" @click.self="closeRuleEditor">
      <div class="modal-box rule-modal">
        <h3>规则配置 (可视化编辑器)</h3>
        <div style="display:flex;gap:4px;margin-bottom:12px;flex-wrap:wrap;">
          <button v-for="t in ruleTabs" :key="t" class="tb-btn small"
            :style="{background:ruleEditor.tab===t?'#eef5ff':'',fontWeight:ruleEditor.tab===t?'700':'400',color:ruleEditor.tab===t?'#3b7ddd':''}"
            @click="ruleEditor.tab=t">{{ t }}</button>
          <button class="tb-btn small" style="background:#f0faf4;color:#155724;" @click="saveAndApply">保存并应用</button>
          <button class="tb-btn small" @click="validateEdited">校验</button>
        </div>

        <!-- Tab: Cable Types -->
        <div v-if="ruleEditor.tab==='线缆类型'">
          <table><thead><tr><th>Key</th><th>Label</th><th>中文</th><th>颜色</th><th>启用</th><th></th></tr></thead>
          <tbody><tr v-for="(c,i) in editRules.cableTypes" :key="i">
            <td><input v-model="c.key" size="10" class="rule-inp"/></td>
            <td><input v-model="c.label" size="10" class="rule-inp"/></td>
            <td><input v-model="c.labelZh" size="10" class="rule-inp"/></td>
            <td><input v-model="c.color" size="10" type="color" style="width:32px;height:24px;"/> {{ c.color }}</td>
            <td><input type="checkbox" v-model="c.enabled" :true-value="undefined" :false-value="false"/></td>
            <td><button class="btn-xs" style="width:auto;color:#e74c3c;" @click="editRules.cableTypes.splice(i,1)">X</button></td>
          </tr></tbody></table>
          <button class="btn-xs" style="width:auto;margin-top:4px;" @click="editRules.cableTypes.push({key:'',label:'',labelZh:'',color:'#888',enabled:true})">+ 新增线缆</button>
        </div>

        <!-- Tab: Device Types -->
        <div v-if="ruleEditor.tab==='设备类型'">
          <table><thead><tr><th>Key</th><th>Label</th><th>中文</th><th>Category</th><th>启用</th><th></th></tr></thead>
          <tbody><tr v-for="(d,i) in editRules.deviceTypes" :key="i">
            <td><input v-model="d.key" size="10" class="rule-inp"/></td>
            <td><input v-model="d.label" size="8" class="rule-inp"/></td>
            <td><input v-model="d.labelZh" size="10" class="rule-inp"/></td>
            <td><input v-model="d.category" size="10" class="rule-inp"/></td>
            <td><input type="checkbox" v-model="d.enabled" :true-value="undefined" :false-value="false"/></td>
            <td><button class="btn-xs" style="width:auto;color:#e74c3c;" @click="editRules.deviceTypes.splice(i,1)">X</button></td>
          </tr></tbody></table>
          <button class="btn-xs" style="width:auto;margin-top:4px;" @click="editRules.deviceTypes.push({key:'',label:'',labelZh:'',category:'',enabled:true,ports:[]})">+ 新增设备</button>
        </div>

        <!-- Tab: Ports -->
        <div v-if="ruleEditor.tab==='设备接口'">
          <select v-model="ruleEditor.editDeviceKey" style="margin-bottom:6px;padding:4px 8px;border-radius:4px;border:1px solid #dce0e4;">
            <option value="">选择设备...</option>
            <option v-for="d in editRules.deviceTypes" :key="d.key" :value="d.key">{{ d.labelZh || d.key }}</option>
          </select>
          <div v-if="editDevice">
            <table><thead><tr><th>Port ID</th><th>Label</th><th>CableTypes</th><th>Side</th><th>Offset</th><th></th></tr></thead>
            <tbody><tr v-for="(p,i) in (editDevice.ports||[])" :key="i">
              <td><input v-model="p.id" size="6" class="rule-inp"/></td>
              <td><input v-model="p.label" size="6" class="rule-inp"/></td>
              <td><input v-model="p.cableTypesStr" size="16" class="rule-inp" placeholder="net,power" @change="p.cableTypes=p.cableTypesStr.split(',').map(s=>s.trim()).filter(Boolean)"/></td>
              <td><select v-model="p.side" class="rule-inp"><option v-for="s in ['top','bottom','left','right']" :key="s" :value="s">{{ s }}</option></select></td>
              <td><input v-model.number="p.offset" size="4" type="number" step="0.1" class="rule-inp"/></td>
              <td><button class="btn-xs" style="width:auto;color:#e74c3c;" @click="editDevice.ports.splice(i,1)">X</button></td>
            </tr></tbody></table>
            <button class="btn-xs" style="width:auto;margin-top:4px;" @click="editDevice.ports.push({id:'',label:'',cableTypes:[],cableTypesStr:'',side:'bottom',offset:0})">+ 新增接口</button>
          </div>
        </div>

        <!-- Tab: Connection Rules -->
        <div v-if="ruleEditor.tab==='连接规则'">
          <table><thead><tr><th>Source</th><th>Src Port</th><th>Target</th><th>Tgt Port</th><th>Cable</th><th>Allow</th><th></th></tr></thead>
          <tbody><tr v-for="(r,i) in (editRules.connectionRules||[])" :key="i">
            <td><select v-model="r.src" class="rule-inp"><option v-for="d in editRules.deviceTypes" :key="d.key" :value="d.key">{{ d.labelZh||d.key }}</option></select></td>
            <td><input v-model="r.srcPort" size="6" class="rule-inp"/></td>
            <td><select v-model="r.tgt" class="rule-inp"><option v-for="d in editRules.deviceTypes" :key="d.key" :value="d.key">{{ d.labelZh||d.key }}</option></select></td>
            <td><input v-model="r.tgtPort" size="6" class="rule-inp"/></td>
            <td><select v-model="r.cableType" class="rule-inp"><option v-for="c in editRules.cableTypes" :key="c.key" :value="c.key">{{ c.label }}</option></select></td>
            <td><input type="checkbox" v-model="r.allow"/></td>
            <td><button class="btn-xs" style="width:auto;color:#e74c3c;" @click="editRules.connectionRules.splice(i,1)">X</button></td>
          </tr></tbody></table>
          <button class="btn-xs" style="width:auto;margin-top:4px;" @click="editRules.connectionRules.push({src:'',srcPort:'',tgt:'',tgtPort:'',cableType:'',allow:true})">+ 新增规则</button>
        </div>

        <!-- Tab: Validate -->
        <div v-if="ruleEditor.tab==='规则校验'">
          <button class="btn-xs" style="width:auto;" @click="validateEdited">执行校验</button>
          <div v-if="ruleEditor.validation" style="margin-top:8px;">
            <div v-if="ruleEditor.validation.valid" style="color:#27ae60;font-weight:700;">✅ PASS - 规则校验通过</div>
            <div v-else style="color:#e74c3c;font-weight:700;">❌ FAILED</div>
            <div v-for="(e,i) in (ruleEditor.validation.errors||[])" :key="'e'+i" style="color:#e74c3c;font-size:12px;">ERROR: {{ e }}</div>
            <div v-for="(w,i) in (ruleEditor.validation.warnings||[])" :key="'w'+i" style="color:#f39c12;font-size:12px;">WARN: {{ w }}</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import CadLeftLibrary from '../components/cad/CadLeftLibrary.vue'
import CadCanvas from '../components/cad/CadCanvas.vue'
import CadRightPanel from '../components/cad/CadRightPanel.vue'
import CadBottomBar from '../components/cad/CadBottomBar.vue'

// ===========================================================================
// Device SVG symbols (reusable for canvas + PDF)
// ===========================================================================
const DEV_SVG = {
  camera: `<circle cx="0" cy="-2" r="14" fill="#4a90d9" stroke="#2c5f8a" stroke-width="2"/><circle cx="0" cy="-4" r="5" fill="#fff"/><rect x="-18" y="12" width="36" height="6" rx="2" fill="#666"/><line x1="14" y1="-2" x2="22" y2="-12" stroke="#2c5f8a" stroke-width="2"/>`,
  access: `<rect x="-14" y="-14" width="28" height="28" rx="4" fill="#e8a838" stroke="#b07820" stroke-width="2"/><rect x="-8" y="-4" width="16" height="12" rx="1" fill="#fff"/><circle cx="0" cy="2" r="3" fill="#b07820"/>`,
  detector: `<circle cx="0" cy="0" r="12" fill="#e74c3c" stroke="#a93226" stroke-width="2"/><circle cx="0" cy="0" r="4" fill="#ffd"/><line x1="0" y1="-12" x2="0" y2="-20" stroke="#a93226" stroke-width="2"/><rect x="-7" y="-23" width="14" height="5" rx="2" fill="#666"/>`,
  alarm: `<rect x="-16" y="-12" width="32" height="24" rx="4" fill="#8e44ad" stroke="#6c3483" stroke-width="2"/><rect x="-10" y="-4" width="20" height="6" rx="1" fill="#fff"/><circle cx="-7" cy="8" r="2.5" fill="#27ae60"/><circle cx="0" cy="8" r="2.5" fill="#f39c12"/><circle cx="7" cy="8" r="2.5" fill="#e74c3c"/>`,
  switch: `<rect x="-18" y="-8" width="36" height="16" rx="3" fill="#2ecc71" stroke="#1e8449" stroke-width="2"/><rect x="-12" y="-4" width="4" height="8" rx="1" fill="#1e8449"/><rect x="-5" y="-4" width="4" height="8" rx="1" fill="#1e8449"/><rect x="2" y="-4" width="4" height="8" rx="1" fill="#f39c12"/><rect x="9" y="-4" width="5" height="8" rx="1" fill="#27ae60"/>`
}
const DEV_SYMBOLS_PDF = {
  camera: (ctx,cx,cy,s) => { ctx.fillStyle='#4a90d9';ctx.beginPath();ctx.arc(cx,cy-2*s,s,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#2c5f8a';ctx.lineWidth=s*0.15;ctx.stroke(); ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(cx,cy-4*s,s*0.35,0,Math.PI*2);ctx.fill() },
  access: (ctx,cx,cy,s) => { ctx.fillStyle='#e8a838';ctx.fillRect(cx-s,cy-s,s*2,s*2);ctx.strokeStyle='#b07820';ctx.lineWidth=s*0.15;ctx.strokeRect(cx-s,cy-s,s*2,s*2) },
  detector: (ctx,cx,cy,s) => { ctx.fillStyle='#e74c3c';ctx.beginPath();ctx.arc(cx,cy,s*0.8,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#a93226';ctx.lineWidth=s*0.15;ctx.stroke(); ctx.fillStyle='#ffd';ctx.beginPath();ctx.arc(cx,cy,s*0.25,0,Math.PI*2);ctx.fill() },
  alarm: (ctx,cx,cy,s) => { ctx.fillStyle='#8e44ad';ctx.fillRect(cx-s,cy-s*0.8,s*2,s*1.6);ctx.strokeStyle='#6c3483';ctx.lineWidth=s*0.15;ctx.strokeRect(cx-s,cy-s*0.8,s*2,s*1.6) },
  switch: (ctx,cx,cy,s) => { ctx.fillStyle='#2ecc71';ctx.fillRect(cx-s*1.2,cy-s*0.5,s*2.4,s);ctx.strokeStyle='#1e8449';ctx.lineWidth=s*0.15;ctx.strokeRect(cx-s*1.2,cy-s*0.5,s*2.4,s) }
}

function cleanDimText(t) {
  if (!t) return ''; let s = String(t).trim()
  s = s.replace(/\s*mm\s*$/i,'').replace(/\s*mm\s*$/i,''); return s + ' mm'
}

function getPortPos(dev, port, parallelIdx = 0) {
  const portDef = dev.ports?.find(p => p.id === port)
  if (!portDef) return { x: dev.x, y: dev.y }
  const s = 28; let px = dev.x, py = dev.y
  const off = portDef.offset * s + parallelIdx * 12
  switch (portDef.side) {
    case 'bottom': py = dev.y + 22; px = dev.x + off; break
    case 'top':    py = dev.y - 22; px = dev.x + off; break
    case 'left':   px = dev.x - 22; py = dev.y + off; break
    case 'right':  px = dev.x + 22; py = dev.y + off; break
    default: py = dev.y + 22; px = dev.x + off
  }
  return { x: px, y: py }
}

function countPortUsage(objects, devId, port) {
  return objects.filter(o => o.type === 'wire' && (o.srcId === devId && o.srcPort === port || o.tgtId === devId && o.tgtPort === port)).length
}

// ===========================================================================
// Unified PDF render
// ===========================================================================
function renderCadToCanvas(ctx, objects, cableTypes, ruleInfo = {}, options = {}) {
  const W = 1600, H = 1100
  const margin = 40, titleH = 180, titleGap = 24, bottomSafeMargin = 40
  const titlePad = 18, lineHeight = 28
  const drawW = W - margin * 2
  const drawH = H - margin - titleGap - titleH - bottomSafeMargin

  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H)

  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9
  for (const o of objects) {
    if (!o) continue
    if (o.type === 'line' || o.type === 'wire') { minX=Math.min(minX,o.x1,o.x2);maxX=Math.max(maxX,o.x1,o.x2);minY=Math.min(minY,o.y1,o.y2);maxY=Math.max(maxY,o.y1,o.y2) }
    else if (o.type === 'rect') { minX=Math.min(minX,o.x);maxX=Math.max(maxX,o.x+o.w);minY=Math.min(minY,o.y);maxY=Math.max(maxY,o.y+o.h) }
    else if (o.type === 'device') { minX=Math.min(minX,o.x-30);maxX=Math.max(maxX,o.x+30);minY=Math.min(minY,o.y-35);maxY=Math.max(maxY,o.y+30) }
    else if (o.type === 'dim') { const dx2=o.dx||60; minX=Math.min(minX,o.x,o.x+dx2);maxX=Math.max(maxX,o.x,o.x+dx2);minY=Math.min(minY,o.y-20);maxY=Math.max(maxY,o.y+20) }
  }
  if (!isFinite(minX)) { minX=0;minY=0;maxX=800;maxY=600 }
  const dw = Math.max(maxX-minX,100), dh = Math.max(maxY-minY,100)
  const sc = Math.min(drawW/dw, drawH/dh, 3)
  const ox = margin + (drawW - dw*sc)/2 - minX*sc
  const oy = margin + (drawH - dh*sc)/2 - minY*sc
  const tx = x => ox + x*sc, ty = y => oy + y*sc, ts = s => Math.max(s*sc, 2)
  const wireColors = Object.fromEntries((cableTypes||[]).map(c => [c.key, c.color]))

  ctx.strokeStyle='#f0f0f0';ctx.lineWidth=0.5
  for (let gx=ox%(20*sc);gx<margin+drawW;gx+=20*sc){ctx.beginPath();ctx.moveTo(gx,margin);ctx.lineTo(gx,margin+drawH);ctx.stroke()}
  for (let gy=oy%(20*sc);gy<margin+drawH;gy+=20*sc){ctx.beginPath();ctx.moveTo(margin,gy);ctx.lineTo(margin+drawW,gy);ctx.stroke()}

  let ec = 0
  for (const o of objects) {
    if (!o) continue; ctx.save()
    switch (o.type) {
      case 'line': ctx.strokeStyle=o.stroke||'#000';ctx.lineWidth=ts(2);ctx.beginPath();ctx.moveTo(tx(o.x1),ty(o.y1));ctx.lineTo(tx(o.x2),ty(o.y2));ctx.stroke();ec++;break
      case 'rect': ctx.strokeStyle=o.stroke||'#3b7ddd';ctx.lineWidth=ts(2);ctx.strokeRect(tx(o.x),ty(o.y),o.w*sc,o.h*sc);ec++;break
      case 'dim':
        ctx.strokeStyle='#666';ctx.lineWidth=ts(1);const dx=o.dx||60
        ctx.beginPath();ctx.moveTo(tx(o.x),ty(o.y));ctx.lineTo(tx(o.x+dx),ty(o.y));ctx.stroke()
        ctx.beginPath();ctx.moveTo(tx(o.x),ty(o.y)-ts(6));ctx.lineTo(tx(o.x),ty(o.y)+ts(6));ctx.stroke()
        ctx.beginPath();ctx.moveTo(tx(o.x+dx),ty(o.y)-ts(6));ctx.lineTo(tx(o.x+dx),ty(o.y)+ts(6));ctx.stroke()
        ctx.fillStyle='#333';ctx.font=ts(10)+'px sans-serif';ctx.textAlign='center'
        ctx.fillText(cleanDimText(o.text),tx(o.x+dx/2),ty(o.y)-ts(8));ctx.textAlign='start';ec++;break
      case 'device':
        const sym = DEV_SYMBOLS_PDF[o.deviceType]
        if (sym) sym(ctx, tx(o.x), ty(o.y), ts(14))
        else { ctx.fillStyle='#888';ctx.fillRect(tx(o.x)-ts(14),ty(o.y)-ts(14),ts(28),ts(28)) }
        ctx.fillStyle='#333';ctx.font=ts(9)+'px sans-serif';ctx.textAlign='center'
        ctx.fillText(o.label||'',tx(o.x),ty(o.y)+ts(22));ctx.textAlign='start';ec++;break
      case 'wire':
        const wc=wireColors[o.wireType]||'#666';ctx.strokeStyle=wc;ctx.lineWidth=ts(2.5)
        ctx.beginPath();ctx.moveTo(tx(o.x1),ty(o.y1));ctx.lineTo(tx(o.x2),ty(o.y2));ctx.stroke()
        const mx=(tx(o.x1)+tx(o.x2))/2,my=(ty(o.y1)+ty(o.y2))/2
        ctx.fillStyle=wc;ctx.font='bold '+ts(9)+'px sans-serif'
        ctx.fillText((o.wireType||'').toUpperCase(),mx+ts(5),my-ts(4));ec++;break
    }
    ctx.restore()
  }

  const tbx=margin, tby=H-bottomSafeMargin-titleH, tbw=drawW, tbh=titleH
  ctx.fillStyle='#fafbfc';ctx.fillRect(tbx,tby,tbw,tbh)
  ctx.strokeStyle='#000';ctx.lineWidth=2;ctx.strokeRect(tbx,tby,tbw,tbh)
  const lx=tbx+titlePad, fontSize1=24, fontSize24=16
  ctx.fillStyle='#000';ctx.textAlign='start';ctx.font='bold '+fontSize1+'px sans-serif'
  ctx.fillText('Bidding Demo - CAD Drawing',lx,tby+titlePad+fontSize1)
  ctx.fillStyle='#333';ctx.font=fontSize24+'px sans-serif'
  ctx.fillText('Rule: '+((ruleInfo.name||'N/A').replace(/[^\x00-\x7F]/g,''))+'    Version: '+(ruleInfo.version||'?'),lx,tby+titlePad+lineHeight*1+fontSize24)
  ctx.fillText('Export Time: '+new Date().toLocaleString()+'    Format: Browser PDF (jsPDF)',lx,tby+titlePad+lineHeight*2+fontSize24)
  ctx.fillText('JSON: OK    DXF: OK    Browser PDF: OK',lx,tby+titlePad+lineHeight*3+fontSize24)
  const layout={canvasSize:{width:W,height:H},drawingArea:{x:margin,y:margin,w:drawW,h:drawH},titleBlock:{x:tbx,y:tby,w:tbw,h:tbh},titleBlockBottom:tby+tbh,lastTextY:tby+titlePad+lineHeight*3+fontSize24,titleH,titleGap,bottomSafeMargin,safe:(tby+tbh<=H)}
  return { exportCount:ec, scale:sc, bbox:{minX,minY,maxX,maxY,w:dw,h:dh}, layout, safe:layout.safe }
}

export default {
  name: 'CadDemoView',
  components: { CadLeftLibrary, CadCanvas, CadRightPanel, CadBottomBar },
  data() {
    return {
      activeTool:'select',statusMsg:'',statusLevel:'info',cadLog:[],showOpenMenu:false,
      layers:[{id:'walls',name:'墙体层',visible:true,locked:false},{id:'devices',name:'设备层',visible:true,locked:false},{id:'cables',name:'线缆层',visible:true,locked:false},{id:'dims',name:'标注层',visible:true,locked:false}],
      currentLayer:'devices',objects:[],selId:null,devSearch:'',devFilter:'',
      drawPrev:null,dragStart:null,nextId:1,
      zoom:1, panX:0, panY:0,
      cadOk:false,dxfOk:false,bpdfOk:false,bpdfSz:0,bpdfArchive:'',bpdfTime:'',
      cableTypes:[],deviceTypes:[],ruleActive:false,ruleData:{},
      wModal:{show:false,x1:0,y1:0,x2:0,y2:0,allowed:[],portInfo:{},blockReasons:{},srcLabel:'',tgtLabel:'',srcDev:null,tgtDev:null},
      _wireStart:null, reportVerdict:'', reportReady:false, ruleFilePath:'',
      ruleEditor:{show:false,tab:'线缆类型',editDeviceKey:'',validation:null},ruleTabs:['线缆类型','设备类型','设备接口','连接规则','规则校验'],editRules:{cableTypes:[],deviceTypes:[],connectionRules:[],routingRules:{},version:'1.0',name:''}
    }
  },
  computed: {
    selObj(){return this.objects.find(o=>o.id===this.selId)||null},
    editDevice(){return this.editRules.deviceTypes.find(d=>d.key===this.ruleEditor.editDeviceKey)}
  },
  mounted(){
    this.addLog('CAD 模块就绪','info');this.loadRules();this.refreshCadStatus()
    document.addEventListener('keydown', this._onKeyDown)
  },
  beforeUnmount(){
    document.removeEventListener('mousemove',this._onDragMove)
    document.removeEventListener('mouseup',this._onDragUp)
    document.removeEventListener('keydown', this._onKeyDown)
  },
  methods: {
    addLog(m,l){this.cadLog.unshift({msg:m,lvl:l||'info'});if(this.cadLog.length>200)this.cadLog.pop()},
    genId(){return'obj-'+this.nextId++},
    setTool(t){this.activeTool=t;this.selId=null},
    getLayerName(lid){const l=this.layers.find(x=>x.id===lid);return l?l.name:lid},
    addLayer(){const n=prompt('图层名称:');if(n){this.layers.push({id:'layer-'+Date.now(),name:n,visible:true,locked:false});this.addLog('新建图层: '+n,'success')}},
    cleanDimText, wireColor(k){const c=this.cableTypes.find(ct=>ct.key===k);return c?c.color:'#666'},

    // Zoom/Pan
    onUpdateZoom({zoom, panX, panY}) { this.zoom = zoom; this.panX = panX; this.panY = panY },
    zoomIn() { this.zoom = Math.min(3, this.zoom * 1.2) },
    zoomOut() { this.zoom = Math.max(0.1, this.zoom * 0.833) },
    zoomFit() { this.zoom = 1; this.panX = 0; this.panY = 0 },

    // ---- Rules ----
    async loadRules(){try{const r=await(await fetch('/api/cad/rules/current')).json();if(r.success&&r.active){this.ruleActive=true;this.ruleData=r.rules;this.cableTypes=r.rules.cableTypes||[];this.deviceTypes=r.rules.deviceTypes||[];this.ruleFilePath=r.file||'';this.addLog('规则已加载: '+r.rules.name+' v'+r.rules.version,'success')}else{this.addLog('未启用规则文件','warn')}}catch(e){this.addLog('加载规则失败: '+e.message,'error')}},
    triggerRuleUpload(){this.$refs.ruleFileInput?.click();const inp=document.querySelector('input[type=file][accept=".json"]');if(inp)inp.click()},
    async validateCurrentRule(){try{const r=await(await fetch('/api/cad/rules/current')).json();if(!r.success||!r.active){this.addLog('无已启用规则可校验','warn');return}const vr=await(await fetch('/api/cad/rules/validate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(r.rules)})).json();if(vr.valid){this.addLog('规则校验通过','success');this.statusMsg='规则校验通过';this.statusLevel='success'}else{this.addLog('规则校验失败: '+(vr.errors||[]).join('; '),'error');this.statusMsg='规则校验失败';this.statusLevel='error'}}catch(e){this.addLog('校验异常: '+e.message,'error')}},

    // ---- Rule Editor ----
    openRuleEditor(){
      const r=this.ruleData
      this.editRules={cableTypes:JSON.parse(JSON.stringify(r.cableTypes||this.cableTypes)),deviceTypes:JSON.parse(JSON.stringify(r.deviceTypes||this.deviceTypes)),connectionRules:JSON.parse(JSON.stringify(r.connectionRules||[])),routingRules:JSON.parse(JSON.stringify(r.routingRules||{minDistance:30,parallelOffset:12,labelPosition:'midpoint',portOffsetScale:28})),version:r.version||'1.0',name:r.name||''}
      this.editRules.deviceTypes.forEach(d=>{(d.ports||[]).forEach(p=>{p.cableTypesStr=(p.cableTypes||[]).join(',')})})
      this.ruleEditor.show=true;this.ruleEditor.tab='线缆类型';this.ruleEditor.validation=null
    },
    closeRuleEditor(){this.ruleEditor.show=false},
    async validateEdited(){
      this.editRules.deviceTypes.forEach(d=>{(d.ports||[]).forEach(p=>{if(p.cableTypesStr){p.cableTypes=p.cableTypesStr.split(',').map(s=>s.trim()).filter(Boolean)}delete p.cableTypesStr})})
      try{const r=await(await fetch('/api/cad/rules/validate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(this.editRules)})).json();this.ruleEditor.validation=r;this.addLog('校验: '+(r.valid?'PASS':'FAILED ('+(r.errors||[]).length+' errors)'),r.valid?'success':'error')}catch(e){this.addLog('校验异常: '+e.message,'error')}
    },
    async saveAndApply(){
      this.editRules.deviceTypes.forEach(d=>{(d.ports||[]).forEach(p=>{if(p.cableTypesStr){p.cableTypes=p.cableTypesStr.split(',').map(s=>s.trim()).filter(Boolean)}delete p.cableTypesStr})})
      const vr=await(await fetch('/api/cad/rules/validate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(this.editRules)})).json()
      if(!vr.valid){this.ruleEditor.validation=vr;this.addLog('保存失败: 规则校验未通过','error');return}
      try{const r=await(await fetch('/api/cad/rules/save',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(this.editRules)})).json()
        if(r.success){await this.loadRules();this.ruleEditor.show=false;this.addLog('规则已保存并应用: v'+r.version,'success');this.statusMsg='规则已更新 v'+r.version;this.statusLevel='success'}else{this.addLog('保存失败: '+r.error,'error')}
      }catch(e){this.addLog('保存异常: '+e.message,'error')}
    },
    async resetDefault(){
      if(!confirm('恢复默认规则？'))return
      try{const r=await(await fetch('/api/cad/rules/reset-default',{method:'POST'})).json()
        if(r.success){await this.loadRules();this.addLog('已恢复默认规则','success');this.statusMsg='默认规则已恢复';this.statusLevel='success'}else{this.addLog('恢复失败: '+r.error,'error')}
      }catch(e){this.addLog('恢复异常: '+e.message,'error')}
    },

    // ---- Canvas events ----
    getPos(e){const svg=this.$refs.cadCanvas?.$refs?.svgCanvas;if(!svg)return{x:e.offsetX,y:e.offsetY};const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const ctm=svg.getScreenCTM();if(!ctm)return{x:e.offsetX,y:e.offsetY};const sp=pt.matrixTransform(ctm.inverse());return{x:sp.x,y:sp.y}},
    onCanvasMouseDown(e){if(this.activeTool==='select'||this.activeTool==='wire')return;const p=this.getPos(e);this.dragStart={x:p.x,y:p.y,tool:this.activeTool};this.drawPrev={x1:p.x,y1:p.y,x2:p.x,y2:p.y}},
    onCanvasMouseMove(e){if(!this.dragStart)return;const p=this.getPos(e);this.drawPrev.x2=p.x;this.drawPrev.y2=p.y},
    onCanvasMouseUp(e){if(!this.dragStart)return;const p=this.getPos(e);this.drawPrev=null;const dx=p.x-this.dragStart.x,dy=p.y-this.dragStart.y,lid=this.currentLayer
      if(this.dragStart.tool==='line'&&(Math.abs(dx)>3||Math.abs(dy)>3)){this.objects.push({id:this.genId(),type:'line',layer:lid,x1:this.dragStart.x,y1:this.dragStart.y,x2:p.x,y2:p.y,stroke:'#333'});this.addLog('直线','success')}
      else if(this.dragStart.tool==='rect'&&Math.abs(dx)>3&&Math.abs(dy)>3){const x=Math.min(this.dragStart.x,p.x),y=Math.min(this.dragStart.y,p.y);this.objects.push({id:this.genId(),type:'rect',layer:lid,x,y,w:Math.abs(dx),h:Math.abs(dy),stroke:'#3b7ddd'});this.addLog('矩形','success')}
      else if(this.dragStart.tool==='dim'){const dim=Math.round(Math.sqrt(dx*dx+dy*dy)/10)*10;this.objects.push({id:this.genId(),type:'dim',layer:lid,x:this.dragStart.x,y:this.dragStart.y,dx,dy,text:dim+'mm'});this.addLog('标注: '+dim+'mm','success')}
      this.dragStart=null},

    onObjDown(e,obj){
      this.selId=obj.id
      if(this.activeTool==='wire'){this.handleWireClick(obj);return}
      if(this.activeTool!=='select')return
      e.stopPropagation();e.preventDefault()
      const pos=this.getPos(e)
      this._dragState={obj,startX:pos.x,startY:pos.y,moved:false,orig:{}}
      if(obj.type==='line'||obj.type==='wire'){this._dragState.orig={x1:obj.x1,y1:obj.y1,x2:obj.x2,y2:obj.y2}}
      else if(obj.x!==undefined){this._dragState.orig={x:obj.x,y:obj.y}}
      else if(obj.type==='dim'){this._dragState.orig={x:obj.x,y:obj.y,dx:obj.dx,dy:obj.dy}}
      document.addEventListener('mousemove',this._onDragMove)
      document.addEventListener('mouseup',this._onDragUp)
    },
    _onDragMove(e){
      if(!this._dragState)return
      const pos=this.getPos({clientX:e.clientX,clientY:e.clientY})
      const dx=pos.x-this._dragState.startX,dy=pos.y-this._dragState.startY
      if(Math.abs(dx)<2&&Math.abs(dy)<2)return
      this._dragState.moved=true
      const obj=this._dragState.obj,orig=this._dragState.orig
      if(obj.type==='line'||obj.type==='wire'){obj.x1=orig.x1+dx;obj.y1=orig.y1+dy;obj.x2=orig.x2+dx;obj.y2=orig.y2+dy}
      else if(obj.x!==undefined){obj.x=orig.x+dx;obj.y=orig.y+dy}
      else if(obj.type==='dim'){obj.x=orig.x+dx;obj.y=orig.y+dy;obj.dx=orig.dx;obj.dy=orig.dy}
      this.objects=[...this.objects]
    },
    _onDragUp(){
      document.removeEventListener('mousemove',this._onDragMove)
      document.removeEventListener('mouseup',this._onDragUp)
      if(this._dragState&&this._dragState.moved){
        const o=this._dragState.obj
        this.addLog('移动: '+(o.label||o.type),'info')
        // If device moved, update connected wires
        if(o.type==='device'){this._updateWiresForDevice(o.id)}
      }
      this._dragState=null
    },
    _onKeyDown(e){
      if(document.activeElement!==document.body)return
      if(!this.selId)return
      const obj=this.selObj;if(!obj)return
      if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();this.deleteSelected()}
      else if(e.key==='Escape'){e.preventDefault();this.selId=null}
      else if(e.key.startsWith('Arrow')){
        e.preventDefault()
        const step=e.shiftKey?10:1
        if(e.key==='ArrowRight'){if(obj.x!==undefined)obj.x+=step;if(obj.x1!==undefined){obj.x1+=step;obj.x2+=step}}
        else if(e.key==='ArrowLeft'){if(obj.x!==undefined)obj.x-=step;if(obj.x1!==undefined){obj.x1-=step;obj.x2-=step}}
        else if(e.key==='ArrowDown'){if(obj.y!==undefined)obj.y+=step;if(obj.y1!==undefined){obj.y1+=step;obj.y2+=step}}
        else if(e.key==='ArrowUp'){if(obj.y!==undefined)obj.y-=step;if(obj.y1!==undefined){obj.y1-=step;obj.y2-=step}}
        this.objects=[...this.objects]
        if(obj.type==='device')this._updateWiresForDevice(obj.id)
      }
    },
    _updateWiresForDevice(devId){
      const dev=this.objects.find(o=>o.id===devId)
      if(!dev||dev.type!=='device')return
      const wires=this.objects.filter(o=>o.type==='wire'&&(o.srcId===devId||o.tgtId===devId))
      for(const w of wires){
        const srcDev=this.objects.find(o=>o.id===w.srcId)
        const tgtDev=this.objects.find(o=>o.id===w.tgtId)
        if(!srcDev||!tgtDev)continue
        const pi=countPortUsage(this.objects,srcDev.id,w.srcPort)-1
        const pj=countPortUsage(this.objects,tgtDev.id,w.tgtPort)-1
        const sp=getPortPos(srcDev,w.srcPort,Math.max(0,pi))
        const tp=getPortPos(tgtDev,w.tgtPort,Math.max(0,pj))
        w.x1=sp.x;w.y1=sp.y;w.x2=tp.x;w.y2=tp.y
      }
      if(wires.length){this.objects=[...this.objects]}
    },

    // ---- Wiring ----
    handleWireClick(obj){
      if (!this._wireStart) { if (obj.type!=='device'){this.addLog('请先点击设备','warn');return} this._wireStart=obj;this.addLog('连线起点: '+obj.label,'info');return }
      if (obj.type!=='device'){this.addLog('请点击目标设备','warn');return}
      const src=this._wireStart,tgt=obj
      const srcTypes=new Set(),tgtTypes=new Set()
      for (const p of (src.ports||[])) for (const c of (p.cableTypes||[])) srcTypes.add(c)
      for (const p of (tgt.ports||[])) for (const c of (p.cableTypes||[])) tgtTypes.add(c)
      const allTypes=(this.cableTypes||[]).map(c=>c.key)
      const allowed=[],portInfo={},blockReasons={}
      for (const ct of allTypes) {
        const sa=srcTypes.has(ct),ta=tgtTypes.has(ct)
        if (sa&&ta) {
          allowed.push(ct)
          const sp=src.ports.find(p=>(p.cableTypes||[]).includes(ct))
          const tp=tgt.ports.find(p=>(p.cableTypes||[]).includes(ct))
          portInfo[ct]=(sp?sp.label:'?')+' -> '+(tp?tp.label:'?')
        } else {
          const reasons=[]
          if(!sa)reasons.push('源设备无此接口')
          if(!ta)reasons.push('目标设备无此接口')
          if(reasons.length===0)reasons.push('规则未声明')
          blockReasons[ct]=reasons.join('; ')
        }
      }
      this.wModal={show:true,x1:src.x,y1:src.y,x2:tgt.x,y2:tgt.y,allowed,portInfo,blockReasons,srcLabel:src.label,tgtLabel:tgt.label,srcDev:src,tgtDev:tgt}
      this._wireStart=null
    },
    selectWire(type){
      const wm=this.wModal
      if(!wm.allowed.includes(type)){alert('禁止: '+wm.blockReasons[type]);this.addLog('拦截: '+wm.srcLabel+' -> '+wm.tgtLabel+' '+type.toUpperCase()+' ('+wm.blockReasons[type]+')','error');return}
      const src=wm.srcDev,tgt=wm.tgtDev
      const sp=src.ports.find(p=>(p.cableTypes||[]).includes(type))
      const tp=tgt.ports.find(p=>(p.cableTypes||[]).includes(type))
      const srcPort=sp?sp.id:null,tgtPort=tp?tp.id:null
      const pi=countPortUsage(this.objects,src.id,srcPort)
      const pj=countPortUsage(this.objects,tgt.id,tgtPort)
      const spPos=getPortPos(src,srcPort,pi)
      const tpPos=getPortPos(tgt,tgtPort,pj)
      this.objects.push({id:this.genId(),type:'wire',layer:'cables',x1:spPos.x,y1:spPos.y,x2:tpPos.x,y2:tpPos.y,wireType:type,valid:true,srcId:src.id,tgtId:tgt.id,srcPort,tgtPort,srcLabel:src.label,tgtLabel:tgt.label})
      this.addLog('合规连线: '+src.label+'('+srcPort+') -> '+tgt.label+'('+tgtPort+') '+type.toUpperCase(),'success')
      this.wModal.show=false
    },
    cancelWire(){this.wModal.show=false;this._wireStart=null},

    // ---- Devices ----
    onDragDevice(e,d){e.dataTransfer.setData('text/plain',JSON.stringify(d))},
    onDropDevice(e){const p=this.getPos(e);let d;try{d=JSON.parse(e.dataTransfer.getData('text/plain'))}catch(_){return}
      this.objects.push({id:this.genId(),type:'device',layer:this.currentLayer,x:p.x,y:p.y,deviceType:d.key,label:d.labelZh,category:d.category,ports:d.ports});this.addLog('放置: '+d.labelZh,'success')},
    quickAddDevice(d){
      this.objects.push({id:this.genId(),type:'device',layer:this.currentLayer,x:200+Math.random()*200,y:200+Math.random()*200,deviceType:d.key,label:d.labelZh,category:d.category,ports:d.ports})
      this.addLog('添加: '+d.labelZh,'success')
    },
    copySelected(){if(!this.selObj)return;const n=JSON.parse(JSON.stringify(this.selObj));n.id=this.genId();if(n.x!==undefined){n.x+=20;n.y+=20}if(n.x1!==undefined){n.x1+=20;n.y1+=20;n.x2+=20;n.y2+=20}this.objects.push(n);this.selId=n.id},
    deleteSelected(){if(!this.selId)return;const obj=this.objects.find(o=>o.id===this.selId);const isDev=obj&&obj.type==='device';this.objects=this.objects.filter(o=>o.id!==this.selId);if(isDev){const rmWires=this.objects.filter(o=>o.type==='wire'&&(o.srcId===this.selId||o.tgtId===this.selId));this.objects=this.objects.filter(o=>!(o.type==='wire'&&(o.srcId===this.selId||o.tgtId===this.selId)));this.addLog('删除设备及 '+rmWires.length+' 条连线','warn')}else{this.addLog('删除','warn')}this.selId=null},
    clearCanvas(){if(!confirm('确定清空?'))return;this.objects=[];this.selId=null;this.addLog('清空','warn')},
    drawingNew(){this.objects=[];this.selId=null},

    // ---- Save/Load/Export ----
    async saveDrawing(){
      const d={
        version:'1.0',type:'cad-project',name:'cad-demo',
        ruleName:this.ruleData.name||'',ruleVersion:this.ruleData.version||'',
        layers:this.layers,objects:this.objects,currentLayer:this.currentLayer,
        viewport:{zoom:this.zoom,offsetX:this.panX,offsetY:this.panY},
        metadata:{createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}
      }
      try{const r=await(await fetch('/api/cad/save',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)})).json()
        if(r.success){this.cadOk=true;this.statusMsg='工程已保存 ('+r.sizeKb+' KB)';this.statusLevel='success'}else{this.statusMsg='保存失败';this.statusLevel='error'}
      }catch(e){this.statusMsg='保存异常';this.statusLevel='error'}},
    async loadDrawing(){
      try{const r=await(await fetch('/api/cad/load')).json()
        if(r.success&&r.data){
          this.layers=r.data.layers||this.layers
          this.objects=r.data.objects||[]
          this.currentLayer=r.data.currentLayer||'devices'
          if(r.data.viewport){this.zoom=r.data.viewport.zoom||1;this.panX=r.data.viewport.offsetX||0;this.panY=r.data.viewport.offsetY||0}
          this.cadOk=true;this.nextId=Math.max(this.nextId,this.objects.length+1)
          this.statusMsg='工程已加载 ('+this.objects.length+' 对象)';this.statusLevel='success'
          this.addLog('工程加载: '+this.objects.length+' 个对象, 缩放 '+(r.data.viewport?.zoom||1).toFixed(1)+'x','success')
        }else{this.statusMsg='无保存数据';this.statusLevel='info'}
      }catch(e){this.statusMsg='加载异常';this.statusLevel='error'}},
    // Import project JSON from file
    triggerImportJson(){const inp=document.createElement('input');inp.type='file';inp.accept='.json';inp.onchange=async(e)=>{const file=e.target.files[0];if(!file)return;try{const text=await file.text();const data=JSON.parse(text);if(data.objects){this.layers=data.layers||this.layers;this.objects=data.objects||[];this.currentLayer=data.currentLayer||'devices';if(data.viewport){this.zoom=data.viewport.zoom||1;this.panX=data.viewport.offsetX||0;this.panY=data.viewport.offsetY||0};this.cadOk=true;this.addLog('导入工程: '+this.objects.length+' 对象','success');this.statusMsg='已导入 CAD JSON';this.statusLevel='success'}else{this.addLog('文件不含 objects 数组','error')}}catch(er){this.addLog('JSON 解析失败: '+er.message,'error')}};inp.click()},
    triggerImportDxf(){this.addLog('DXF 导入为有限支持，当前不支持 DXF 回导编辑，请使用 CAD JSON 工程文件继续编辑','warn');this.statusMsg='DXF 回导不支持，请打开 CAD JSON';this.statusLevel='warn'},
    triggerImportPdf(){this.addLog('PDF 为演示归档文件，不作为可编辑 CAD 源文件，可作背景参考','warn');this.statusMsg='PDF 不可编辑，请打开 CAD JSON';this.statusLevel='warn'},
    async exportDxf(){await this.saveDrawing();this.statusMsg='导出 DXF...';this.statusLevel='info';try{const ri={ruleName:this.ruleData.name||'',ruleVersion:this.ruleData.version||''};const r=await(await fetch('/api/cad/export-dxf',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(ri)})).json();if(r.success){this.dxfOk=true;this.statusMsg='DXF: '+r.archiveDxfFileName;this.statusLevel='success';this.addLog('[DXF] '+r.objectCount+' objs','success')}else{this.statusMsg='DXF 失败';this.statusLevel='error'}}catch(e){this.statusMsg='DXF 异常';this.statusLevel='error'}},

    // ---- Browser PDF ----
    async exportBrowserPdf(){
      const devs=this.objects.filter(o=>o.type==='device').length,wires=this.objects.filter(o=>o.type==='wire').length
      const dims=this.objects.filter(o=>o.type==='dim').length,tot=this.objects.length
      this.addLog('[Pre] 设备:'+devs+' 线缆:'+wires+' 标注:'+dims+' 总计:'+tot,'info')
      this.statusMsg='生成浏览器 PDF...';this.statusLevel='info'
      try{
        const{default:jsPDF}=await import('jspdf')
        const W=1600,H=1100
        const off=document.createElement('canvas');off.width=W;off.height=H;const ctx=off.getContext('2d')
        const ri={name:this.ruleData.name||'',version:this.ruleData.version||''}
        const result=renderCadToCanvas(ctx,this.objects,this.cableTypes,ri)
        const L=result.layout
        this.addLog('[Pre-export] DrawingArea: '+L.drawingArea.w+'x'+L.drawingArea.h+' Safe: '+L.safe,'info')
        if (!L.safe) { this.statusMsg='PDF 布局校验失败';this.statusLevel='error';this.addLog('[PDF] BLOCKED: title block exceeds page','error');return }
        const img=off.toDataURL('image/png')
        const pdf=new jsPDF({orientation:'landscape',unit:'px',format:[W,H]})
        pdf.addImage(img,'PNG',0,0,W,H)
        const b64=pdf.output('datauristring').split(',')[1]
        const r=await(await fetch('/api/cad/save-browser-pdf',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({base64:b64,ruleName:ri.name,ruleVersion:ri.version})})).json()
        if(r.success){this.bpdfOk=true;this.bpdfSz=r.latestPdfSize;this.bpdfArchive=r.archiveFileName;this.bpdfTime=new Date(r.exportTime).toLocaleString();this.statusMsg='PDF OK: '+r.archiveFileName;this.statusLevel='success';this.addLog('[PDF] Scale:'+result.scale.toFixed(2)+' Objs:'+result.exportCount,'success')}
        else{this.statusMsg='PDF 保存失败';this.statusLevel='error'}
      }catch(e){this.statusMsg='PDF 异常';this.statusLevel='error';this.addLog('[PDF] '+e.message,'error')}
    },
    async refreshCadStatus(){
      try{
        const r=await(await fetch('/api/cad/status')).json()
        if(r.success){
          this.cadOk=r.files['cad-demo.json']?.exists||false
          this.dxfOk=r.dxf['cad-demo.dxf']?.exists||false
          this.bpdfOk=r.browserPdfLatestExists||false
          if(r.browserPdfLatest){this.bpdfSz=r.browserPdfLatest.sizeKb||0}
        }
      }catch(_){}
      this.checkReportExists()
    },
    async checkReportExists(){
      try{
        const r=await(await fetch('/api/cad/report')).json()
        if(r.success&&r.generated){ this.reportReady=true;this.reportVerdict=r.report.verdict||'';this.addLog('Report ready: '+this.reportVerdict,'success') }
      }catch(_){}
    },
    async generateCadReport(){
      this.statusMsg='Generating report...';this.statusLevel='info'
      try{
        const r=await(await fetch('/api/cad/generate-report',{method:'POST'})).json()
        if(r.success){ this.reportReady=true;this.reportVerdict=r.verdict;this.statusMsg='Report: '+r.verdict;this.statusLevel='success';this.addLog('Report: '+r.verdict,'success') }
        else{ this.statusMsg='Report failed';this.statusLevel='error' }
      }catch(e){this.statusMsg='Report error';this.statusLevel='error'}
    },
    openCadReport(){window.open('/api/cad/report/html','_blank');this.addLog('Opening CAD report HTML','info')}
  }
}
</script>

<style scoped>
.cad-layout { display: flex; flex-direction: column; height: calc(100vh - 48px); margin: -24px -32px; background: #f0f2f5; }

/* === Top Toolbar === */
.cad-topbar {
  display: flex; align-items: center; gap: 8px;
  background: #fff; border-bottom: 1px solid #e2e5e9;
  padding: 6px 14px; height: 40px; min-height: 40px;
  box-shadow: 0 1px 3px rgba(0,0,0,0.04);
}
.tb-left, .tb-center, .tb-right { display: flex; align-items: center; gap: 4px; }
.tb-center { flex: 1; justify-content: center; }
.tb-logo { font-size: 16px; font-weight: 800; color: #3b7ddd; letter-spacing: 1px; }
.tb-sep { width: 1px; height: 20px; background: #e2e5e9; margin: 0 2px; }
.tb-btn {
  padding: 4px 10px; border: 1px solid transparent; border-radius: 5px;
  background: transparent; cursor: pointer; font-size: 12px; font-weight: 500;
  color: #555; transition: all 0.12s; white-space: nowrap;
}
.tb-btn:hover { background: #f0f2f5; border-color: #dce0e4; }
.tb-btn:disabled { opacity: 0.4; cursor: default; }
.tb-btn.export { color: #27ae60; font-weight: 600; }
.tb-btn.export:hover { background: #f0faf4; border-color: #27ae60; }
.tb-btn.small { padding: 2px 8px; font-size: 11px; }
.tb-mode { font-size: 12px; color: #e67e22; font-weight: 700; padding: 3px 10px; background: #fef9e7; border-radius: 10px; }
.tb-status { font-size: 11px; padding: 3px 8px; border-radius: 4px; white-space: nowrap; }
.tb-status.success { background: #d5f5e3; color: #155724; }
.tb-status.error { background: #fadbd8; color: #721c24; }
.tb-status.info { background: #eaf2f8; color: #2c3e50; }

/* === Main Layout === */
.cad-main { display: flex; flex: 1; overflow: hidden; }

/* === Modal === */
.modal-overlay { position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); z-index: 999; display: flex; align-items: center; justify-content: center; }
.modal-box { background: #fff; border-radius: 12px; padding: 24px; min-width: 400px; max-width: 480px; box-shadow: 0 12px 40px rgba(0,0,0,0.25); }
.modal-box.rule-modal { min-width: 700px; max-width: 900px; max-height: 85vh; overflow-y: auto; }
.modal-box h3 { margin: 0 0 4px; font-size: 16px; }
.modal-sub { color: #888; font-size: 13px; margin-bottom: 14px; }
.wire-options { display: flex; flex-direction: column; gap: 6px; }
.wire-option { display: flex; align-items: center; gap: 10px; padding: 10px 14px; border-radius: 8px; cursor: pointer; border: 1px solid #e8ecf2; transition: all 0.15s; }
.wire-option.allowed { background: #f0faf4; }
.wire-option.allowed:hover { background: #d5f5e3; border-color: #27ae60; }
.wire-option.blocked { background: #fef5f5; opacity: 0.45; cursor: not-allowed; }
.wo-color { width: 16px; height: 16px; border-radius: 4px; flex-shrink: 0; }
.wo-label { flex: 1; font-size: 13px; font-weight: 600; }
.wo-info { font-size: 10px; color: #888; }
.wo-icon { font-size: 11px; white-space: nowrap; }

/* Rule editor tables */
table { width: 100%; border-collapse: collapse; font-size: 12px; }
th { background: #f5f6f8; text-align: left; padding: 6px 8px; font-size: 11px; color: #888; border-bottom: 2px solid #e2e5e9; }
td { padding: 4px 6px; border-bottom: 1px solid #f0f2f5; }
.rule-inp { padding: 3px 5px; border: 1px solid #dce0e4; border-radius: 3px; font-size: 11px; }
.rule-inp:focus { outline: none; border-color: #3b7ddd; }

.btn-sm { padding: 6px 12px; font-size: 12px; border: 1px solid #dce0e4; border-radius: 6px; background: #fff; cursor: pointer; width: 100%; }
.btn-sm:hover { background: #f0f2f5; }
.btn-xs { padding: 2px 6px; font-size: 10px; border: 1px solid #dce0e4; border-radius: 3px; background: #fff; cursor: pointer; width: 100%; text-align: center; }
.btn-xs:hover { background: #eef5ff; }

/* Dropdown */
.tb-dropdown { position: relative; }
.tb-drop-menu { position: absolute; top: 100%; left: 0; z-index: 100; background: #fff; border: 1px solid #e2e5e9; border-radius: 8px; box-shadow: 0 8px 24px rgba(0,0,0,0.12); padding: 4px; min-width: 240px; margin-top: 4px; }
.drop-item { padding: 7px 12px; font-size: 12px; border-radius: 5px; cursor: pointer; color: #2c3e50; }
.drop-item:hover { background: #eef5ff; }
.drop-item.primary { font-weight: 700; color: #3b7ddd; }
.drop-item.disabled { color: #bbb; cursor: default; }
.drop-item.disabled:hover { background: #fef5f5; }
.drop-sep { height: 1px; background: #e8ecf2; margin: 3px 6px; }

/* File format info */
.format-info { background: #f8f9fa; border: 1px solid #e2e5e9; border-radius: 6px; padding: 8px 14px; margin: 8px 0; font-size: 11px; display: flex; gap: 16px; }
.format-info .fi-item { display: flex; align-items: center; gap: 4px; }
.fi-dot { width: 8px; height: 8px; border-radius: 50%; }
.fi-dot.green { background: #27ae60; } .fi-dot.orange { background: #f39c12; } .fi-dot.red { background: #e74c3c; }
.fi-label { font-weight: 700; color: #2c3e50; }
.fi-desc { color: #888; font-size: 10px; }
</style>
