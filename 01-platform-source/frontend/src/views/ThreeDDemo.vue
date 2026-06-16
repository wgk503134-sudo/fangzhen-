<template>
  <div class="three-demo">
    <h1>3D 模块 — 实时编辑器</h1>
    <p class="subtitle">资产加载 → 实时放置 → TransformControls → 端口连线 → 导出 GLB</p>

    <!-- ===== Mode Toggle ===== -->
    <div class="action-bar">
      <button class="btn" :class="{ active: mode==='edit' }" @click="switchMode('edit')">✏️ 编辑模式</button>
      <button class="btn" :class="{ active: mode==='preview-original' }" @click="switchMode('preview-original')" :disabled="!glbOriginalExists">🧊 预览原始 GLB</button>
      <button class="btn" :class="{ active: mode==='preview-compressed' }" @click="switchMode('preview-compressed')" :disabled="!glbCompressedExists">📦 预览压缩 GLB</button>
      <span class="btn-sep"></span>
      <button class="btn" @click="toggleAssetLib">📦 设备库 ({{ assetLib.length }})</button>
      <button class="btn" @click="exportGlb" :disabled="running">
        {{ running==='export'?'⏳':'🧊' }} 导出原始 GLB
      </button>
      <button class="btn" @click="compressGlb" :disabled="running">
        {{ running==='compress'?'⏳':'📦' }} 压缩 GLB
      </button>
      <button v-if="sceneState.devices.length>0" class="btn" @click="clearAllDevices" :disabled="running" style="color:#e74c3c;">🗑 清除场景</button>
      <button class="btn btn-primary" @click="refreshStatus" :disabled="running">🔄 刷新</button>
      <span class="btn-sep"></span>
      <button class="btn btn-report" @click="generateReport" :disabled="running">📋 报告</button>
      <button class="btn btn-report" @click="openReport" :disabled="!reportReady">📄 打开</button>
    </div>

    <!-- Mode indicator -->
    <div class="mode-badge" :class="mode">
      {{ mode==='edit' ? '✏️ 实时编辑 — 场景设备: '+sceneState.devices.length+' | 连线: '+sceneState.connections.length :
         mode==='preview-original' ? '🧊 预览原始 GLB' : '📦 预览压缩 GLB' }}
    </div>

    <!-- Report status -->
    <div v-if="reportStatus" class="report-status" :class="reportStatus.level">{{ reportStatus.msg }}</div>

    <!-- ===== Main Layout ===== -->
    <div class="editor-layout">
      <!-- Left: Asset Library -->
      <div v-if="showAssetLib && mode==='edit'" class="asset-sidebar">
        <h3>设备资产库</h3>
        <div class="asset-grid-side">
          <div v-for="a in assetLib" :key="a.key" class="asset-card-mini"
               :class="{ 'is-failed': a.metadataFailed }"
               draggable="true"
               @dragstart="onDragStart($event, a)"
               @click="quickAddDevice(a)">
            <div class="card-icon">{{ deviceIcon(a.key) }}</div>
            <div class="card-info">
              <div class="card-name">{{ a.labelZh }}</div>
              <div class="card-meta-sm">{{ a.modelSizeKb }}KB | {{ a.portCount }}口</div>
              <div class="card-meta-sm">{{ (a.cableTypes||[]).join(' ') || '无接口' }}</div>
            </div>
            <div v-if="a.mountZones && a.mountZones.length" class="card-zones">
              <select v-model="quickZone[a.key]" class="zone-mini" @click.stop>
                <option v-for="z in a.mountZones" :key="z" :value="z">{{ z }}</option>
              </select>
            </div>
          </div>
        </div>
        <div style="font-size:11px;color:#888;margin-top:6px">点击快速添加 ｜ 拖拽到画布</div>
      </div>

      <!-- Center: 3D Canvas -->
      <div class="canvas-area"
           @dragover.prevent="onDragOver"
           @drop.prevent="onDrop"
           @click.left="onCanvasClick">
        <div ref="canvasContainer" class="canvas-container"></div>
        <div v-if="dragOverZone" class="drag-hint">释放以添加到 {{ dragOverZone }}</div>
        <div v-if="mode!=='edit'" class="preview-label-floating">{{ mode==='preview-original' ? 'GLB 预览模式' : '压缩 GLB 预览模式' }}</div>
        <div v-if="mode==='edit' && sceneState.devices.length===0 && !loadingAny" class="canvas-empty">
          <p>📦 从左侧设备库添加设备，或拖拽设备卡片到此处</p>
        </div>
      </div>

      <!-- Right: Panels -->
      <div v-if="mode==='edit'" class="right-panels">
        <!-- Instance List -->
        <div class="panel-box">
          <h4>设备实例 ({{ sceneState.devices.length }})</h4>
          <div class="inst-list">
            <div v-for="d in sceneState.devices" :key="d.id" class="inst-row"
                 :class="{ selected: selectedId===d.id }"
                 @click="selectDevice(d.id)">
              <span class="inst-id">{{ d.id }}</span>
              <span class="inst-name">{{ d.labelZh }}</span>
              <span class="inst-zone">{{ d.mountZone }}</span>
              <span class="inst-pos-sm">({{ d.position.x.toFixed(1) }},{{ d.position.y.toFixed(1) }},{{ d.position.z.toFixed(1) }})</span>
              <button class="btn-xs del" @click.stop="deleteDevice(d.id)">✕</button>
            </div>
          </div>
          <!-- Position Editor -->
          <div v-if="selectedDevice" class="pos-editor">
            <h4>{{ selectedDevice.id }}</h4>
            <div class="tool-mode-row">
              <button class="btn-xs" :class="{active:transformMode==='translate'}" @click="setTransformMode('translate')" title="移动模式 (T)">✋ 移动</button>
              <button class="btn-xs" :class="{active:transformMode==='rotate'}" @click="setTransformMode('rotate')" title="旋转模式 (R)">🔄 旋转</button>
              <span style="font-size:10px;color:#888;">拖拽手柄 / 方向键微调</span>
            </div>
            <div class="pos-row">
              <label>X <input type="number" v-model.number="editPos.x" step="0.05" class="pos-inp" @change="onPosFormChange"/></label>
              <label>Y <input type="number" v-model.number="editPos.y" step="0.05" class="pos-inp" @change="onPosFormChange"/></label>
              <label>Z <input type="number" v-model.number="editPos.z" step="0.05" class="pos-inp" @change="onPosFormChange"/></label>
            </div>
            <div class="pos-row">
              <label>RY <input type="number" v-model.number="editPos.ry" step="5" class="pos-inp" @change="onPosFormChange"/></label>
              <label>区域 <select v-model="editPos.mountZone" class="pos-sel" @change="onPosFormChange">
                <option v-for="z in (selectedDevice.mountZones||['bench-top','wall-panel','rack-area'])" :key="z" :value="z">{{ z }}</option>
              </select></label>
            </div>
          </div>
        </div>

        <!-- Connection Panel -->
        <div class="panel-box" v-if="sceneState.devices.length>=2">
          <h4>端口连线 ({{ sceneState.connections.length }})</h4>
          <div class="conn-form">
            <select v-model="connSrc" @change="onConnSrcChg"><option value="">源设备</option><option v-for="d in sceneState.devices" :key="d.id" :value="d.id">{{ d.id }}｜{{ d.labelZh }}</option></select>
            <select v-model="connSrcPort"><option value="">源端口</option><option v-for="p in srcPortOptions" :key="p.id" :value="p.id">{{ p.label }} ({{ (p.cableTypes||[]).join(',') }})</option></select>
            <select v-model="connTgt" @change="onConnTgtChg"><option value="">目标设备</option><option v-for="d in sceneState.devices" :key="d.id" :value="d.id" :disabled="d.id===connSrc">{{ d.id }}｜{{ d.labelZh }}</option></select>
            <select v-model="connTgtPort"><option value="">目标端口</option><option v-for="p in tgtPortOptions" :key="p.id" :value="p.id">{{ p.label }} ({{ (p.cableTypes||[]).join(',') }})</option></select>
            <select v-model="connType"><option value="">线型</option><option v-for="ct in cableTypes" :key="ct.key" :value="ct.key">{{ ct.labelZh||ct.key }}</option></select>
            <button class="btn-sm" @click="validateConnection" :disabled="!connSrc||!connSrcPort||!connTgt||!connTgtPort||!connType">校验并连线</button>
          </div>
          <div v-if="connResult" class="conn-result" :class="connResult.valid?'ok':'fail'">{{ connResult.message }}</div>
          <div class="conn-list" v-if="sceneState.connections.length>0">
            <div v-for="c in sceneState.connections" :key="c.id" class="conn-item">
              <span class="c-id">{{ c.id }}</span>
              <span class="c-path">{{ c.sourceDeviceId }}.{{ c.sourcePortId }} → {{ c.targetDeviceId }}.{{ c.targetPortId }}</span>
              <span class="c-type" :style="{color:cableColor(c.cableType)}">{{ c.cableType }}</span>
              <button class="btn-xs del" @click="deleteConnection(c.id)">✕</button>
            </div>
          </div>
        </div>

        <!-- Actions -->
        <div class="panel-box">
          <button class="btn" @click="saveScene" style="width:100%">💾 保存场景到 scene.json</button>
        </div>
      </div>
    </div>

    <!-- Log -->
    <div class="log-bar" v-if="log.length>0">
      <div v-for="(e,i) in log.slice(0,5)" :key="i" class="log-line" :class="e.level">{{ e.time }} {{ e.msg }}</div>
    </div>
    <div v-if="error" class="error-box"><strong>错误：</strong> {{ error }}</div>
  </div>
</template>

<script>
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js'

// ============================================================
// Module-scoped Three.js state (NEVER inside Vue data())
// ============================================================
let scene, camera, renderer, orbitControls, transformControls
let animationId, currentPreviewGroup
let ambientLight, hemiLight, dirLight1, dirLight2, gridHelper
let raycaster, mouse, groundPlane

// Device & port maps
let deviceGroupMap = {}     // deviceId -> THREE.Group (imported GLB + port children)
let portIndicatorMap = {}   // deviceId -> { portId: THREE.Mesh }
let cableMap = {}           // connectionId -> THREE.Group (tube + label)
let modelCache = {}         // deviceType -> THREE.Group (cached source for cloning)
let zoneHelpers = []        // zone visualization objects
let cableMats = {}          // cableType -> THREE.Material (cached)

// Pre-configured loaders
const dracoLoader = new DRACOLoader()
dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/')

// ============================================================
// Cable colors
// ============================================================
const CABLE_COLORS = { network: 0x3b7ddd, power: 0xe67e22, alarm: 0xe74c3c, access: 0x27ae60 }
const CABLE_COLORS_HEX = { network: '#3b7ddd', power: '#e67e22', alarm: '#e74c3c', access: '#27ae60' }
const DEVICE_ICONS = { camera:'📷', switch:'🔌', 'access-controller':'🚪', 'ir-sensor':'🎯', 'alarm-host':'🚨', 'cable-tray':'📏', 'training-bench':'🪑', 'wall-panel':'🧱', rack:'🗄️' }

// Zone default positions
const ZONE_POSITIONS = {
  'wall-panel':      { base:{x:-0.6,y:0.25,z:0.5}, step:{x:0.22,y:0,z:0} },
  'rack-area':       { base:{x:-1.5,y:0.15,z:0.25}, step:{x:0,y:0,z:0.15} },
  'bench-top':       { base:{x:0.8,y:0.84,z:0}, step:{x:0.3,y:0,z:0} },
  'cable-tray-zone': { base:{x:0.2,y:1.05,z:0.55}, step:{x:0.25,y:0,z:0} },
  'pole-zone':       { base:{x:1.5,y:0.4,z:1.0}, step:{x:0,y:0.18,z:0} },
  'corner-zone':     { base:{x:-0.9,y:0.25,z:0.7}, step:{x:0,y:0.08,z:0} }
}

export default {
  name: 'ThreeDDemoView',
  data() {
    return {
      mode: 'edit',         // 'edit' | 'preview-original' | 'preview-compressed'
      sceneState: { devices: [], connections: [], zones: [], selectedDeviceId: null, updatedAt: null },
      selectedId: null,
      editPos: { x:0, y:0, z:0, ry:0, mountZone:'' },
      assetLib: [], cableTypes: [],
      showAssetLib: true,
      loadingAny: false,
      instanceCounters: {},
      quickZone: {},
      dragOverZone: null,
      transformMode: 'translate',
      // Connection form
      connSrc: '', connSrcPort: '', connTgt: '', connTgtPort: '', connType: '', connResult: null,
      // Action state
      running: false, error: null, log: [],
      files: {}, compression: null,
      reportReady: false, reportStatus: null
    }
  },
  computed: {
    selectedDevice() { return this.sceneState.devices.find(d => d.id === this.selectedId) || null },
    glbOriginalExists() {
      return this.files['security-demo-realistic-original.glb']?.exists || this.files['security-demo-original.glb']?.exists
    },
    glbCompressedExists() {
      return this.files['security-demo-realistic-compressed.glb']?.exists || this.files['security-demo-compressed.glb']?.exists
    },
    srcPortOptions() {
      if (!this.connSrc) return []
      const dev = this.sceneState.devices.find(d => d.id === this.connSrc)
      const asset = this.assetLib.find(a => a.key === (dev ? dev.deviceType : ''))
      return asset ? (asset.ports || []) : []
    },
    tgtPortOptions() {
      if (!this.connTgt) return []
      const dev = this.sceneState.devices.find(d => d.id === this.connTgt)
      const asset = this.assetLib.find(a => a.key === (dev ? dev.deviceType : ''))
      return asset ? (asset.ports || []) : []
    }
  },
  mounted() {
    this.loadAssetLib()
    initThreeJS(this)
    // Auto-load infrastructure models on startup
    this.$nextTick(() => { autoLoadInfrastructure(this) })
    window.addEventListener('resize', onResize)
  },
  beforeUnmount() {
    disposeAll()
    window.removeEventListener('resize', onResize)
  },
  methods: {
    addLog(msg, level) {
      const t = new Date().toLocaleTimeString()
      this.log.unshift({ time: t, msg, level: level||'info' })
      if (this.log.length > 500) this.log.pop()
    },
    deviceIcon(k) { return DEVICE_ICONS[k] || '📦' },
    cableColor(t) { return CABLE_COLORS_HEX[t] || '#888' },

    async apiCall(method, url, body) {
      const opts = { method, headers: { 'Content-Type': 'application/json' } }
      if (body) opts.body = JSON.stringify(body)
      const res = await fetch(url, opts)
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || `HTTP ${res.status}`)
      return data
    },

    // ===== Asset Library =====
    async loadAssetLib() {
      try {
        const r = await (await fetch('/api/3d/device-library')).json()
        if (r.success) {
          this.assetLib = r.devices || []
          this.cableTypes = r.cableTypes || []
          for (const a of this.assetLib) {
            this.quickZone[a.key] = (a.mountZones && a.mountZones.length) ? a.mountZones[0] : 'bench-top'
          }
        }
        await this.refreshStatus()
      } catch (e) { this.addLog('Asset lib load failed: '+e.message, 'error') }
    },

    toggleAssetLib() { this.showAssetLib = !this.showAssetLib },

    // ===== Mode Switch =====
    switchMode(m) {
      if (this.mode === m) return
      if (m === 'edit') {
        switchToEditMode(this)
      } else if (m === 'preview-original') {
        switchToPreviewMode(this, 'original')
      } else if (m === 'preview-compressed') {
        switchToPreviewMode(this, 'compressed')
      }
    },

    // ===== Quick Add (click) =====
    async quickAddDevice(asset) {
      if (this.mode !== 'edit') return
      const zone = this.quickZone[asset.key] || (asset.mountZones && asset.mountZones[0]) || 'bench-top'
      await addDeviceToScene(this, asset, zone, null)
    },

    // ===== Drag & Drop =====
    onDragStart(e, asset) {
      e.dataTransfer.setData('application/device-type', asset.key)
      e.dataTransfer.setData('application/device-zone', this.quickZone[asset.key] || asset.mountZones?.[0] || 'bench-top')
      e.dataTransfer.effectAllowed = 'copy'
    },
    onDragOver(e) {
      if (!renderer || !camera || !groundPlane) return
      const rect = this.$refs.canvasContainer.getBoundingClientRect()
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(mouse, camera)
      const hits = raycaster.intersectObject(groundPlane)
      if (hits.length > 0) {
        const p = hits[0].point
        this.dragOverZone = detectZone(p)
        e.dataTransfer.dropEffect = 'copy'
      } else {
        this.dragOverZone = null
      }
    },
    async onDrop(e) {
      this.dragOverZone = null
      const dt = e.dataTransfer.getData('application/device-type')
      const dz = e.dataTransfer.getData('application/device-zone')
      if (!dt) return
      const asset = this.assetLib.find(a => a.key === dt)
      if (!asset) return
      const zone = dz || this.quickZone[dt] || asset.mountZones?.[0] || 'bench-top'
      // Get drop point
      let targetPoint = null
      if (groundPlane && camera) {
        const rect = this.$refs.canvasContainer.getBoundingClientRect()
        mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
        mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
        raycaster.setFromCamera(mouse, camera)
        const hits = raycaster.intersectObject(groundPlane)
        if (hits.length > 0) targetPoint = hits[0].point
      }
      if (targetPoint) {
        await addDeviceToScene(this, asset, zone, targetPoint)
      } else {
        await addDeviceToScene(this, asset, zone, null)
      }
    },

    // ===== Canvas Click for Selection =====
    onCanvasClick(e) {
      if (this.mode !== 'edit') return
      if (!raycaster || !camera || !scene) return
      const rect = this.$refs.canvasContainer.getBoundingClientRect()
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(mouse, camera)
      // Build list of all device group meshes
      const targets = []
      for (const [id, grp] of Object.entries(deviceGroupMap)) {
        grp.traverse(c => { if (c.isMesh && c.userData?.selectable !== false) targets.push(c) })
      }
      const hits = raycaster.intersectObjects(targets, false)
      if (hits.length > 0) {
        // Walk up to find device group
        let obj = hits[0].object
        while (obj && !deviceGroupMap[obj.name] && obj.parent) obj = obj.parent
        const devId = obj ? obj.name : null
        if (devId && deviceGroupMap[devId]) {
          this.selectDevice(devId)
          return
        }
      }
      // Clicked empty space — deselect
      this.deselectDevice()
    },

    // ===== Device Selection & Transform =====
    setTransformMode(mode) {
      this.transformMode = mode
      if (transformControls) {
        transformControls.setMode(mode)
        this.addLog(`[Tool] ${mode==='translate'?'移动':'旋转'}模式`, 'info')
      }
    },
    selectDevice(id) {
      if (this.selectedId === id) return
      this.deselectDevice()
      this.selectedId = id
      this.sceneState.selectedDeviceId = id
      const dev = this.sceneState.devices.find(d => d.id === id)
      if (!dev) return
      this.editPos = {
        x: dev.position.x, y: dev.position.y, z: dev.position.z,
        ry: dev.rotation?.y || 0, mountZone: dev.mountZone
      }
      // Attach TransformControls
      const group = deviceGroupMap[id]
      if (group && transformControls) {
        transformControls.attach(group)
        this.addLog(`[Select] ${id} (${dev.labelZh})`, 'info')
      }
      // Highlight
      highlightDevice(id)
    },
    deselectDevice() {
      if (this.selectedId) {
        unhighlightDevice(this.selectedId)
        if (transformControls) transformControls.detach()
      }
      this.selectedId = null
      this.sceneState.selectedDeviceId = null
      this.editPos = { x:0, y:0, z:0, ry:0, mountZone:'' }
    },

    // ===== Position Edit from Form =====
    onPosFormChange() {
      if (!this.selectedId) return
      const group = deviceGroupMap[this.selectedId]
      if (!group) return
      group.position.set(this.editPos.x, this.editPos.y, this.editPos.z)
      group.rotation.y = THREE.MathUtils.degToRad(this.editPos.ry)
      // Sync to sceneState
      const dev = this.sceneState.devices.find(d => d.id === this.selectedId)
      if (dev) {
        dev.position = { x: this.editPos.x, y: this.editPos.y, z: this.editPos.z }
        dev.rotation = { x: 0, y: this.editPos.ry, z: 0 }
        dev.mountZone = this.editPos.mountZone
        this.sceneState.updatedAt = new Date().toISOString()
      }
      updateCablesForDevice(this.selectedId)
      this.addLog(`[Position] ${this.selectedId} → (${this.editPos.x.toFixed(2)},${this.editPos.y.toFixed(2)},${this.editPos.z.toFixed(2)})`, 'info')
    },

    // ===== Delete Device =====
    deleteDevice(id) {
      if (this.selectedId === id) this.deselectDevice()
      // Remove from Three.js scene
      const group = deviceGroupMap[id]
      if (group) {
        disposeGroup(group)
        if (group.parent) group.parent.remove(group)
        delete deviceGroupMap[id]
        delete portIndicatorMap[id]
      }
      // Remove from sceneState
      this.sceneState.devices = this.sceneState.devices.filter(d => d.id !== id)
      // Remove related connections
      const conns = this.sceneState.connections.filter(c => c.sourceDeviceId===id || c.targetDeviceId===id)
      for (const c of conns) this.removeCableFromScene(c.id)
      this.sceneState.connections = this.sceneState.connections.filter(c => c.sourceDeviceId!==id && c.targetDeviceId!==id)
      this.sceneState.updatedAt = new Date().toISOString()
      this.addLog(`[Delete] Device ${id} removed`, 'warn')
    },
    clearAllDevices() {
      if (this.sceneState.devices.length === 0) return
      if (!confirm(`确定清除场景中全部 ${this.sceneState.devices.length} 个设备和 ${this.sceneState.connections.length} 条连线？`)) return
      this.deselectDevice()
      // Remove all device groups from scene
      for (const [id, grp] of Object.entries(deviceGroupMap)) {
        disposeGroup(grp)
        if (grp.parent) grp.parent.remove(grp)
      }
      deviceGroupMap = {}
      portIndicatorMap = {}
      // Remove all cables
      for (const [id, grp] of Object.entries(cableMap)) {
        disposeGroup(grp)
        if (grp.parent) grp.parent.remove(grp)
      }
      cableMap = {}
      // Clear state
      this.sceneState.devices = []
      this.sceneState.connections = []
      this.instanceCounters = {}
      this.sceneState.updatedAt = new Date().toISOString()
      this.selectedId = null
      this.addLog('[Clear] All devices and connections removed from scene', 'warn')
    },

    // ===== Connection Management =====
    onConnSrcChg() { this.connSrcPort = ''; this.connResult = null },
    onConnTgtChg() { this.connTgtPort = ''; this.connResult = null },

    async validateConnection() {
      this.connResult = null
      try {
        const r = await this.apiCall('POST', '/api/3d/validate-connection', {
          srcDeviceId: this.connSrc, srcPortId: this.connSrcPort,
          tgtDeviceId: this.connTgt, tgtPortId: this.connTgtPort,
          cableType: this.connType,
          sceneDevices: this.sceneState.devices.map(d => ({ id:d.id, deviceType:d.deviceType, labelZh:d.labelZh, position:d.position }))
        })
        this.connResult = r
        if (r.valid) {
          // Create cable in 3D scene
          this.addConnectionToScene(r)
          this.addLog(`[Connect] ${r.message}`, 'success')
        } else {
          this.addLog(`[Connect] BLOCKED: ${r.message}`, 'error')
        }
      } catch (e) {
        this.connResult = { valid: false, message: e.message }
        this.addLog('[Connect] Error: '+e.message, 'error')
      }
    },

    addConnectionToScene(validationResult) {
      const id = 'conn-' + String(this.sceneState.connections.length + 1).padStart(3, '0')
      const conn = {
        id, sourceDeviceId: this.connSrc, sourcePortId: this.connSrcPort,
        targetDeviceId: this.connTgt, targetPortId: this.connTgtPort,
        cableType: this.connType, valid: true
      }
      this.sceneState.connections.push(conn)
      this.sceneState.updatedAt = new Date().toISOString()
      // Create 3D cable
      create3DCable(id, conn, this)
      this.connResult = null
    },

    deleteConnection(id) {
      this.removeCableFromScene(id)
      this.sceneState.connections = this.sceneState.connections.filter(c => c.id !== id)
      this.sceneState.updatedAt = new Date().toISOString()
      this.addLog(`[Delete] Cable ${id} removed`, 'warn')
    },

    removeCableFromScene(id) {
      const obj = cableMap[id]
      if (obj) {
        disposeGroup(obj)
        if (obj.parent) obj.parent.remove(obj)
        delete cableMap[id]
      }
    },

    // ===== Scene Save =====
    async saveScene() {
      try {
        const sceneData = {
          devices: this.sceneState.devices.map(d => ({
            id: d.id, deviceType: d.deviceType, labelZh: d.labelZh, labelEn: d.labelEn,
            modelPath: d.modelPath, mountZone: d.mountZone,
            position: d.position, rotation: d.rotation,
            ports3d: d.ports3d, dimensions: d.dimensions
          })),
          connections: this.sceneState.connections.map(c => ({
            id: c.id, sourceDeviceId: c.sourceDeviceId, sourcePortId: c.sourcePortId,
            targetDeviceId: c.targetDeviceId, targetPortId: c.targetPortId,
            cableType: c.cableType, valid: true
          }))
        }
        await this.apiCall('POST', '/api/3d/save-scene', sceneData)
        this.addLog('[Save] scene.json updated', 'success')
      } catch (e) { this.addLog('[Save] FAIL: '+e.message, 'error') }
    },

    // ===== Export & Compress =====
    async exportGlb() {
      this.running = 'export'; this.error = null
      this.addLog('[Export] Saving scene then running Blender...', 'info')
      try {
        await this.saveScene()
        const data = await this.apiCall('POST', '/api/3d/export-glb')
        this.addLog(`[Export] OK — ${data.data.sizeKb} KB → ${data.data.file}`, 'success')
        await this.refreshStatus()
      } catch (e) {
        this.error = e.message
        this.addLog('[Export] FAIL: '+e.message, 'error')
      } finally { this.running = false }
    },

    async compressGlb() {
      this.running = 'compress'; this.error = null
      this.addLog('[Compress] Running gltf-transform...', 'info')
      try {
        const data = await this.apiCall('POST', '/api/3d/compress-glb')
        const d = data.data
        this.addLog(`[Compress] ${d.originalSizeKb}KB → ${d.compressedSizeKb}KB (${d.compressionRatio}%)`, d.targetMet?'success':'warn')
        await this.refreshStatus()
      } catch (e) {
        this.error = e.message
        this.addLog('[Compress] FAIL: '+e.message, 'error')
      } finally { this.running = false }
    },

    async refreshStatus() {
      try {
        const data = await this.apiCall('GET', '/api/3d/status')
        this.files = data.files || {}
        this.compression = data.compression || null
      } catch (_) {}
      this.checkReportExists()
    },

    async checkReportExists() {
      try {
        const r = await (await fetch('/api/3d/report')).json()
        if (r.success && r.generated) {
          this.reportReady = true
          this.reportStatus = { level:'success', msg:`报告就绪 — ${r.report.verdict||'N/A'}` }
        }
      } catch (_) {}
    },
    async generateReport() {
      this.running = 'report'
      try {
        const d = await this.apiCall('POST', '/api/3d/generate-report')
        this.reportReady = true
        this.reportStatus = { level: d.verdict==='PASS'?'success':'error', msg: `结论: ${d.verdict} — ${d.summary}` }
        this.addLog(`[Report] ${d.verdict}`, d.verdict==='PASS'?'success':'error')
      } catch (e) {
        this.reportStatus = { level:'error', msg: e.message }
      } finally { this.running = false }
    },
    openReport() {
      window.open('/api/3d/report/html', '_blank')
    }
  }
}

// ==================================================================
// Zone Detection
// ==================================================================
function detectZone(point) {
  if (!point) return null
  const { x, y, z } = point
  if (Math.abs(z - 0.5) < 0.2 && y < 0.5) return 'wall-panel'
  if (Math.abs(x + 1.5) < 0.3 && y < 0.5) return 'rack-area'
  if (x > 0.5 && y > 0.7) return 'bench-top'
  if (y > 0.9) return 'cable-tray-zone'
  if (x > 1.2 && y > 0.3) return 'pole-zone'
  if (x < -0.7 && z > 0.6) return 'corner-zone'
  return 'bench-top'
}

// ==================================================================
// Device Addition
// ==================================================================
async function addDeviceToScene(vm, asset, zone, targetPoint) {
  if (!scene) return
  vm.loadingAny = true

  // Validate placement
  try {
    const vr = await vm.apiCall('POST', '/api/3d/validate-placement', { deviceType: asset.key, zone })
    if (!vr.valid) {
      vm.addLog(`[Placement] BLOCKED: ${vr.message}`, 'error')
      vm.loadingAny = false
      return
    }
  } catch (e) {
    vm.addLog(`[Placement] Validation error: ${e.message}`, 'warn')
    // Continue with placement anyway
  }

  // Generate instance ID
  vm.instanceCounters[asset.key] = (vm.instanceCounters[asset.key] || 0) + 1
  const idx = vm.instanceCounters[asset.key]
  const id = `${asset.key}-${String(idx).padStart(2, '0')}`

  // Compute position
  let pos
  if (targetPoint) {
    pos = { x: targetPoint.x, y: targetPoint.y, z: targetPoint.z }
    // Snap Y for bench-top
    if (zone === 'bench-top') pos.y = 0.84
  } else {
    pos = getNextDefaultPosition(asset.key, zone, vm.sceneState.devices)
  }

  vm.addLog(`[Add] ${id} (${asset.labelZh}) → ${zone} @ (${pos.x.toFixed(2)},${pos.y.toFixed(2)},${pos.z.toFixed(2)})`, 'info')

  // Load model
  let modelGroup = null
  try {
    modelGroup = await loadModelToScene(asset.key, asset.modelPath)
  } catch (e) {
    vm.addLog(`[Add] Model load FAILED for ${asset.key}: ${e.message}`, 'error')
    // Create fallback box
    modelGroup = createFallbackModel(asset.key)
  }

  // Create device group
  const deviceGroup = new THREE.Group()
  deviceGroup.name = id
  deviceGroup.position.set(pos.x, pos.y, pos.z)
  if (modelGroup) {
    // Clone the cached model (clone materials for per-instance highlighting)
    modelGroup.traverse(child => {
      if (child.isMesh) {
        const matClone = Array.isArray(child.material)
          ? child.material.map(m => m.clone())
          : child.material.clone()
        const cloneMesh = new THREE.Mesh(child.geometry, matClone)
        cloneMesh.name = child.name
        cloneMesh.userData.selectable = true
        deviceGroup.add(cloneMesh)
      }
    })
  }

  // Add port indicators as children
  const ports = asset.ports || []
  const portMap = {}
  for (const port of ports) {
    const pp = port.position || {}
    const colorHex = port.color || '#888888'
    const color = new THREE.Color(colorHex)
    const sphereGeo = new THREE.SphereGeometry(0.012, 8, 8)
    const sphereMat = new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.3, emissive: color, emissiveIntensity: 0.4 })
    const sphere = new THREE.Mesh(sphereGeo, sphereMat)
    sphere.name = `port_${port.id}`
    sphere.position.set(pp.x || 0, pp.y || 0, pp.z || 0)
    sphere.userData.selectable = false
    sphere.userData.isPort = true
    sphere.userData.portId = port.id
    deviceGroup.add(sphere)
    portMap[port.id] = sphere

    // Port label using sprite
    const canvas = document.createElement('canvas')
    canvas.width = 128; canvas.height = 32
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 20px Arial'
    ctx.textAlign = 'center'; ctx.fillText(port.label || '', 64, 22)
    const tex = new THREE.CanvasTexture(canvas); tex.minFilter = THREE.LinearFilter
    const spriteMat = new THREE.SpriteMaterial({ map: tex, transparent: true })
    const sprite = new THREE.Sprite(spriteMat)
    sprite.scale.set(0.08, 0.02, 1)
    sprite.position.set((pp.x||0)+0.015, (pp.y||0)+0.02, pp.z||0)
    sprite.userData.selectable = false
    deviceGroup.add(sprite)
  }
  portIndicatorMap[id] = portMap

  // Add to scene
  scene.add(deviceGroup)
  deviceGroupMap[id] = deviceGroup

  // Add to sceneState
  vm.sceneState.devices.push({
    id, deviceType: asset.key, labelZh: asset.labelZh, labelEn: asset.labelEn,
    modelPath: asset.modelPath, mountZone: zone, mountZones: asset.mountZones,
    position: pos, rotation: { x: 0, y: 0, z: 0 },
    ports3d: ports, dimensions: asset.dimensions, portCount: asset.portCount
  })
  vm.sceneState.updatedAt = new Date().toISOString()
  vm.loadingAny = false
}

function getNextDefaultPosition(deviceType, mountZone, existingDevices) {
  const sameZone = existingDevices.filter(d => d.mountZone === mountZone)
  const count = sameZone.length
  const zp = ZONE_POSITIONS[mountZone] || ZONE_POSITIONS['bench-top']
  return {
    x: +(zp.base.x + count * zp.step.x).toFixed(2),
    y: +(zp.base.y + count * zp.step.y).toFixed(2),
    z: +(zp.base.z + count * zp.step.z).toFixed(2)
  }
}

async function loadModelToScene(deviceType, modelPath) {
  if (modelCache[deviceType]) return modelCache[deviceType]
  return new Promise((resolve, reject) => {
    const loader = new GLTFLoader()
    loader.setMeshoptDecoder(MeshoptDecoder)
    loader.setDRACOLoader(dracoLoader)
    loader.load(modelPath,
      (gltf) => {
        modelCache[deviceType] = gltf.scene
        resolve(gltf.scene)
      },
      undefined,
      (err) => reject(new Error(err?.message || 'Load failed'))
    )
  })
}

function createFallbackModel(deviceType) {
  const geo = new THREE.BoxGeometry(0.1, 0.1, 0.1)
  const mat = new THREE.MeshStandardMaterial({ color: 0x888888 })
  const mesh = new THREE.Mesh(geo, mat)
  const group = new THREE.Group()
  group.add(mesh)
  return group
}

// ==================================================================
// 3D Cable Creation
// ==================================================================
function create3DCable(connId, conn, vm) {
  if (!scene) return

  const srcPos = getPortWorldPos(conn.sourceDeviceId, conn.sourcePortId)
  const tgtPos = getPortWorldPos(conn.targetDeviceId, conn.targetPortId)
  if (!srcPos || !tgtPos) {
    // Try device center fallback
    createCableBetweenCenters(connId, conn)
    return
  }

  const color = CABLE_COLORS[conn.cableType] || 0x888888
  // Build curved path
  const mid = new THREE.Vector3(
    (srcPos.x + tgtPos.x) / 2,
    Math.max(srcPos.y, tgtPos.y) + 0.08,
    (srcPos.z + tgtPos.z) / 2
  )
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(srcPos.x, srcPos.y, srcPos.z),
    mid,
    new THREE.Vector3(tgtPos.x, tgtPos.y, tgtPos.z)
  )

  const tubeGeo = new THREE.TubeGeometry(curve, 20, 0.003, 8, false)
  if (!cableMats[conn.cableType]) {
    cableMats[conn.cableType] = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.3, emissive: color, emissiveIntensity: 0.2 })
  }
  const tube = new THREE.Mesh(tubeGeo, cableMats[conn.cableType])
  tube.name = `cable_${connId}`

  // Cable label
  const canvas = document.createElement('canvas')
  canvas.width = 256; canvas.height = 32
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#' + color.toString(16).padStart(6, '0')
  ctx.font = 'bold 18px Arial'; ctx.textAlign = 'center'
  ctx.fillText(conn.cableType.toUpperCase(), 128, 22)
  const tex = new THREE.CanvasTexture(canvas); tex.minFilter = THREE.LinearFilter
  const spriteMat = new THREE.SpriteMaterial({ map: tex, transparent: true })
  const sprite = new THREE.Sprite(spriteMat)
  sprite.scale.set(0.15, 0.02, 1)
  sprite.position.copy(mid)

  const cableGroup = new THREE.Group()
  cableGroup.name = `cableGroup_${connId}`
  cableGroup.add(tube)
  cableGroup.add(sprite)
  scene.add(cableGroup)
  cableMap[connId] = cableGroup
  vm.addLog(`[Cable] ${connId}: ${conn.sourceDeviceId}.${conn.sourcePortId} → ${conn.targetDeviceId}.${conn.targetPortId} (${conn.cableType})`, 'success')
}

function createCableBetweenCenters(connId, conn) {
  const srcGrp = deviceGroupMap[conn.sourceDeviceId]
  const tgtGrp = deviceGroupMap[conn.targetDeviceId]
  if (!srcGrp || !tgtGrp) return
  const srcPos = srcGrp.position.clone()
  const tgtPos = tgtGrp.position.clone()
  const color = CABLE_COLORS[conn.cableType] || 0x888888
  const mid = new THREE.Vector3((srcPos.x+tgtPos.x)/2, Math.max(srcPos.y,tgtPos.y)+0.1, (srcPos.z+tgtPos.z)/2)
  const curve = new THREE.QuadraticBezierCurve3(srcPos, mid, tgtPos)
  const tubeGeo = new THREE.TubeGeometry(curve, 16, 0.003, 8, false)
  if (!cableMats[conn.cableType]) {
    cableMats[conn.cableType] = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.3 })
  }
  const tube = new THREE.Mesh(tubeGeo, cableMats[conn.cableType])
  const grp = new THREE.Group(); grp.name = `cableGroup_${connId}`; grp.add(tube)
  scene.add(grp)
  cableMap[connId] = grp
}

function getPortWorldPos(deviceId, portId) {
  const group = deviceGroupMap[deviceId]
  if (!group) return null
  // Find port mesh in group
  let portMesh = null
  group.traverse(child => {
    if (child.userData?.isPort && child.userData?.portId === portId) {
      portMesh = child
    }
  })
  if (!portMesh) return null
  const v = new THREE.Vector3()
  portMesh.getWorldPosition(v)
  return v
}

function updateCablesForDevice(deviceId) {
  for (const [connId, grp] of Object.entries(cableMap)) {
    // Find which connection this is
    const conn = findConnectionById(connId)
    if (!conn) continue
    if (conn.sourceDeviceId === deviceId || conn.targetDeviceId === deviceId) {
      // Rebuild cable
      if (grp.parent) grp.parent.remove(grp)
      disposeGroup(grp)
      delete cableMap[connId]
      // Recreate
      create3DCableSilent(connId, conn)
    }
  }
}

function findConnectionById(connId) {
  // This is a module-level problem. We need access to sceneState.
  // Use a global ref set by the Vue component
  if (!_sceneStateRef) return null
  return _sceneStateRef.connections.find(c => c.id === connId)
}
let _sceneStateRef = null

function create3DCableSilent(connId, conn) {
  if (!scene) return
  const srcPos = getPortWorldPos(conn.sourceDeviceId, conn.sourcePortId)
  const tgtPos = getPortWorldPos(conn.targetDeviceId, conn.targetPortId)
  if (!srcPos || !tgtPos) return
  const color = CABLE_COLORS[conn.cableType] || 0x888888
  const mid = new THREE.Vector3((srcPos.x+tgtPos.x)/2, Math.max(srcPos.y,tgtPos.y)+0.08, (srcPos.z+tgtPos.z)/2)
  const curve = new THREE.QuadraticBezierCurve3(srcPos, mid, tgtPos)
  const tubeGeo = new THREE.TubeGeometry(curve, 20, 0.003, 8, false)
  if (!cableMats[conn.cableType]) {
    cableMats[conn.cableType] = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.3, emissive: color, emissiveIntensity: 0.2 })
  }
  const tube = new THREE.Mesh(tubeGeo, cableMats[conn.cableType])
  const grp = new THREE.Group(); grp.name = `cableGroup_${connId}`; grp.add(tube)
  scene.add(grp)
  cableMap[connId] = grp
}

// ==================================================================
// Device Highlight
// ==================================================================
function highlightDevice(id) {
  const group = deviceGroupMap[id]
  if (!group) return
  group.traverse(child => {
    if (child.isMesh && child.userData?.selectable !== false) {
      if (!child.userData._origEmissive) {
        child.userData._origEmissive = child.material.emissive ? child.material.emissive.getHex() : 0
        child.userData._origEmissiveIntensity = child.material.emissiveIntensity || 0
      }
      child.material.emissive = new THREE.Color(0x4488ff)
      child.material.emissiveIntensity = 0.5
    }
  })
  // Show port indicators brighter
  const pmap = portIndicatorMap[id]
  if (pmap) {
    for (const [pid, sphere] of Object.entries(pmap)) {
      sphere.material.emissiveIntensity = 0.8
      sphere.scale.set(1.5, 1.5, 1.5)
    }
  }
}

function unhighlightDevice(id) {
  const group = deviceGroupMap[id]
  if (!group) return
  group.traverse(child => {
    if (child.isMesh && child.userData?.selectable !== false && child.userData?._origEmissive !== undefined) {
      child.material.emissive = new THREE.Color(child.userData._origEmissive)
      child.material.emissiveIntensity = child.userData._origEmissiveIntensity
      delete child.userData._origEmissive
      delete child.userData._origEmissiveIntensity
    }
  })
  // Restore port indicators
  const pmap = portIndicatorMap[id]
  if (pmap) {
    for (const [pid, sphere] of Object.entries(pmap)) {
      sphere.material.emissiveIntensity = 0.4
      sphere.scale.set(1, 1, 1)
    }
  }
}

// ==================================================================
// Mode Switching
// ==================================================================
function switchToEditMode(vm) {
  // Remove preview group
  if (currentPreviewGroup) {
    disposeGroup(currentPreviewGroup)
    if (currentPreviewGroup.parent) currentPreviewGroup.parent.remove(currentPreviewGroup)
    currentPreviewGroup = null
  }
  // Show edit scene objects
  showEditScene(true)
  // Enable controls
  if (orbitControls) orbitControls.enabled = true
  if (transformControls) transformControls.enabled = true
  vm.mode = 'edit'
  vm.addLog('[Mode] Edit mode', 'info')
}

function switchToPreviewMode(vm, type) {
  // Hide edit scene objects
  showEditScene(false)
  // Detach transform
  if (transformControls) { transformControls.detach(); transformControls.enabled = false }
  vm.deselectDevice()
  // Load preview GLB
  // Prefer realistic GLB, fallback to legacy
  let filename = type === 'original' ? 'security-demo-realistic-original.glb' : 'security-demo-realistic-compressed.glb'
  // Fallback: try legacy names
  if (type === 'original' && vm.files['security-demo-original.glb']?.exists && !vm.files['security-demo-realistic-original.glb']?.exists) {
    filename = 'security-demo-original.glb'
  }
  if (type === 'compressed' && vm.files['security-demo-compressed.glb']?.exists && !vm.files['security-demo-realistic-compressed.glb']?.exists) {
    filename = 'security-demo-compressed.glb'
  }
  const url = `/outputs/3d/${filename}`
  vm.addLog(`[Preview] Loading ${url}...`, 'info')

  // Remove old preview
  if (currentPreviewGroup) {
    disposeGroup(currentPreviewGroup)
    if (currentPreviewGroup.parent) currentPreviewGroup.parent.remove(currentPreviewGroup)
    currentPreviewGroup = null
  }

  const loader = new GLTFLoader()
  loader.setMeshoptDecoder(MeshoptDecoder)
  loader.setDRACOLoader(dracoLoader)
  loader.load(url,
    (gltf) => {
      currentPreviewGroup = gltf.scene
      scene.add(currentPreviewGroup)
      // Adjust camera
      const box = new THREE.Box3().setFromObject(currentPreviewGroup)
      const center = new THREE.Vector3(); box.getCenter(center)
      const size = new THREE.Vector3(); box.getSize(size)
      const dist = Math.max(size.x, size.y, size.z, 0.1) * 2.5
      camera.position.set(center.x + dist*0.7, center.y + dist*0.5, center.z + dist)
      camera.lookAt(center)
      orbitControls.target.copy(center); orbitControls.update()
      vm.mode = 'preview-' + type
      vm.addLog(`[Preview] ${filename} loaded`, 'success')
    },
    undefined,
    (err) => {
      vm.addLog(`[Preview] FAIL: ${err?.message || err}`, 'error')
      switchToEditMode(vm)
    }
  )
}

function showEditScene(visible) {
  for (const [id, grp] of Object.entries(deviceGroupMap)) {
    grp.visible = visible
  }
  for (const [id, grp] of Object.entries(cableMap)) {
    grp.visible = visible
  }
  for (const h of zoneHelpers) {
    h.visible = visible
  }
}

// ==================================================================
// Three.js Init
// ==================================================================
function initThreeJS(vm) {
  const container = vm.$refs.canvasContainer
  if (!container) return
  const w = container.clientWidth
  const h = container.clientHeight || 500

  // Scene
  scene = new THREE.Scene()
  scene.background = new THREE.Color(0x2c3e50)

  // Lights
  ambientLight = new THREE.AmbientLight(0xffffff, 0.5); scene.add(ambientLight)
  hemiLight = new THREE.HemisphereLight(0xddeeff, 0x8899aa, 0.7); scene.add(hemiLight)
  dirLight1 = new THREE.DirectionalLight(0xffffff, 1.5); dirLight1.position.set(8, 12, 8); scene.add(dirLight1)
  dirLight2 = new THREE.DirectionalLight(0xffeedd, 0.5); dirLight2.position.set(-5, 3, -3); scene.add(dirLight2)

  // Ground grid
  gridHelper = new THREE.GridHelper(8, 20, 0x445566, 0x334455); scene.add(gridHelper)

  // Ground plane for raycasting
  const groundGeo = new THREE.PlaneGeometry(8, 8)
  const groundMat = new THREE.MeshBasicMaterial({ visible: false })
  groundPlane = new THREE.Mesh(groundGeo, groundMat)
  groundPlane.rotation.x = -Math.PI / 2
  groundPlane.position.y = 0
  groundPlane.name = 'groundPlane'
  scene.add(groundPlane)

  // Zone visualization
  createZoneHelpers()

  // Camera
  camera = new THREE.PerspectiveCamera(50, w / Math.max(h, 1), 0.01, 100)
  camera.position.set(4, 3.5, 5)
  camera.lookAt(0, 0.5, 0.5)

  // Renderer
  renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setSize(w, h)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.shadowMap.enabled = true
  container.appendChild(renderer.domElement)

  // OrbitControls
  orbitControls = new OrbitControls(camera, renderer.domElement)
  orbitControls.target.set(0, 0.6, 0.5)
  orbitControls.enableDamping = true
  orbitControls.dampingFactor = 0.12
  orbitControls.update()

  // TransformControls
  transformControls = new TransformControls(camera, renderer.domElement)
  transformControls.setMode('translate')
  transformControls.setSize(1.0)  // Larger gizmo for easier grabbing
  transformControls.setTranslationSnap(0.05)  // Snap to 5cm grid
  transformControls.setRotationSnap(Math.PI / 18)  // Snap to 10° increments
  transformControls.addEventListener('dragging-changed', (event) => {
    orbitControls.enabled = !event.value
    if (event.value) {
      vm.addLog('[Transform] Dragging started', 'info')
    } else {
      vm.addLog('[Transform] Dragging ended', 'info')
    }
  })
  transformControls.addEventListener('objectChange', () => {
    if (!vm.selectedId) return
    const group = deviceGroupMap[vm.selectedId]
    if (!group) return
    // Sync to editPos form
    vm.editPos.x = +group.position.x.toFixed(2)
    vm.editPos.y = +group.position.y.toFixed(2)
    vm.editPos.z = +group.position.z.toFixed(2)
    vm.editPos.ry = +THREE.MathUtils.radToDeg(group.rotation.y).toFixed(1)
    // Update sceneState
    const dev = vm.sceneState.devices.find(d => d.id === vm.selectedId)
    if (dev) {
      dev.position = { x: vm.editPos.x, y: vm.editPos.y, z: vm.editPos.z }
      dev.rotation = { x: 0, y: vm.editPos.ry, z: 0 }
      vm.sceneState.updatedAt = new Date().toISOString()
    }
    // Update cables
    updateCablesForDevice(vm.selectedId)
  })
  scene.add(transformControls)

  // Raycaster
  raycaster = new THREE.Raycaster()
  raycaster.far = 50
  mouse = new THREE.Vector2()

  // Set sceneState ref for cable updates
  _sceneStateRef = vm.sceneState

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (vm.mode !== 'edit') return
    if (e.key === 't' && !e.ctrlKey && !e.metaKey) { vm.setTransformMode('translate') }
    if (e.key === 'r' && !e.ctrlKey && !e.metaKey) { vm.setTransformMode('rotate') }
    if (e.key === 'Escape') { vm.deselectDevice(); vm.addLog('[Tool] Deselected', 'info') }
    if (e.key === 'Delete' && vm.selectedId) { vm.deleteDevice(vm.selectedId) }
  })

  animate()
}

function createZoneHelpers() {
  const zoneDefs = [
    { name: 'wall-panel', pos: [0, 0.2, 0.5], size: [1.2, 0.8, 0.01], color: 0x4477aa },
    { name: 'bench-top', pos: [0.8, 0.83, 0], size: [1.0, 0.01, 0.5], color: 0x997744 },
    { name: 'rack-area', pos: [-1.5, 0.3, 0.25], size: [0.5, 0.6, 0.5], color: 0x555566 },
    { name: 'cable-tray-zone', pos: [0.2, 0.95, 0.55], size: [0.5, 0.01, 0.1], color: 0x667766 },
    { name: 'pole-zone', pos: [1.5, 0.5, 1.0], size: [0.1, 1.0, 0.1], color: 0x665544 },
    { name: 'corner-zone', pos: [-0.9, 0.25, 0.7], size: [0.3, 0.5, 0.3], color: 0x447766 },
  ]
  for (const z of zoneDefs) {
    const geo = new THREE.BoxGeometry(z.size[0], z.size[1], z.size[2])
    const mat = new THREE.MeshBasicMaterial({ color: z.color, transparent: true, opacity: 0.15, depthWrite: false })
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.set(z.pos[0], z.pos[1], z.pos[2])
    mesh.name = `zone_${z.name}`
    mesh.userData.isZone = true
    scene.add(mesh)
    zoneHelpers.push(mesh)

    // Outline
    const edges = new THREE.EdgesGeometry(geo)
    const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: z.color, transparent: true, opacity: 0.4, depthTest: false }))
    line.position.copy(mesh.position)
    line.userData.isZone = true
    scene.add(line)
    zoneHelpers.push(line)
  }
}

// ==================================================================
// Auto-load infrastructure models (wall-panel, bench, rack, tray)
// ==================================================================
async function autoLoadInfrastructure(vm) {
  const infraDevices = [
    { key: 'wall-panel', zone: 'wall-panel' },
    { key: 'training-bench', zone: 'bench-top' },
    { key: 'rack', zone: 'rack-area' },
    { key: 'cable-tray', zone: 'cable-tray-zone' }
  ]
  for (const infra of infraDevices) {
    const asset = vm.assetLib.find(a => a.key === infra.key)
    if (!asset) continue
    // Skip if already loaded
    if (vm.sceneState.devices.find(d => d.deviceType === infra.key)) continue
    try {
      await addDeviceToScene(vm, asset, infra.zone, null)
      vm.addLog(`[Infra] ${asset.labelZh} auto-loaded`, 'info')
    } catch (e) {
      vm.addLog(`[Infra] Failed to load ${infra.key}: ${e.message}`, 'warn')
    }
  }
  // Populate zones in sceneState
  vm.sceneState.zones = [
    { name: 'wall-panel', mountTypes: ['wall-panel'], position: { x:0, y:0.2, z:0.5 } },
    { name: 'bench-top', mountTypes: ['bench-top'], position: { x:0.8, y:0.83, z:0 } },
    { name: 'rack-area', mountTypes: ['rack-area'], position: { x:-1.5, y:0.3, z:0.25 } },
    { name: 'cable-tray-zone', mountTypes: ['cable-tray-zone'], position: { x:0.2, y:0.95, z:0.55 } },
    { name: 'pole-zone', mountTypes: ['pole-zone'], position: { x:1.5, y:0.5, z:1.0 } },
    { name: 'corner-zone', mountTypes: ['corner-zone'], position: { x:-0.9, y:0.25, z:0.7 } }
  ]
  vm.sceneState.updatedAt = new Date().toISOString()
  vm.addLog('[Infra] All infrastructure loaded', 'success')
}

// ==================================================================
// Animation Loop
// ==================================================================
function animate() {
  animationId = requestAnimationFrame(animate)
  if (orbitControls) orbitControls.update()
  if (renderer && scene && camera) renderer.render(scene, camera)
}

function onResize() {
  if (!renderer || !camera) return
  const container = document.querySelector('.canvas-container')
  if (!container) return
  const w = container.clientWidth; const h = container.clientHeight || 500
  camera.aspect = w / Math.max(h, 1); camera.updateProjectionMatrix()
  renderer.setSize(w, h)
}

// ==================================================================
// Cleanup
// ==================================================================
function disposeAll() {
  if (animationId) { cancelAnimationFrame(animationId); animationId = null }
  if (transformControls) { transformControls.detach(); transformControls.dispose(); transformControls = null }
  if (orbitControls) { orbitControls.dispose(); orbitControls = null }
  if (currentPreviewGroup) { disposeGroup(currentPreviewGroup); currentPreviewGroup = null }
  // Dispose all device groups
  for (const [id, grp] of Object.entries(deviceGroupMap)) { disposeGroup(grp); if (grp.parent) grp.parent.remove(grp) }
  deviceGroupMap = {}; portIndicatorMap = {}
  // Dispose cables
  for (const [id, grp] of Object.entries(cableMap)) { disposeGroup(grp); if (grp.parent) grp.parent.remove(grp) }
  cableMap = {}
  // Dispose zone helpers
  for (const h of zoneHelpers) { if (h.geometry) h.geometry.dispose(); if (h.material) h.material.dispose(); if (h.parent) h.parent.remove(h) }
  zoneHelpers = []
  // Model cache (dispose geometry too since these are originals)
  for (const [k, grp] of Object.entries(modelCache)) { disposeGroup(grp, true) }
  modelCache = {}
  // Renderer
  if (renderer) {
    renderer.dispose()
    if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement)
    renderer = null
  }
  scene = null; camera = null; gridHelper = null; groundPlane = null
  ambientLight = null; hemiLight = null; dirLight1 = null; dirLight2 = null
  raycaster = null; mouse = null; _sceneStateRef = null
}

function disposeGroup(grp, disposeGeom = false) {
  if (!grp) return
  grp.traverse(child => {
    // Dispose materials always (device instances have cloned materials)
    if (child.material) {
      if (Array.isArray(child.material)) child.material.forEach(m => m.dispose())
      else child.material.dispose()
    }
    // Dispose geometry only if explicitly requested (cached models share geometry)
    if (disposeGeom && child.geometry) {
      child.geometry.dispose()
    }
  })
}
</script>

<style scoped>
.three-demo { max-width: 100%; }
h1 { font-size: 22px; margin: 0 0 4px; }
.subtitle { color: #6c7a89; margin-bottom: 12px; font-size: 13px; }
h3 { font-size: 14px; margin: 0 0 6px; }
h4 { font-size: 13px; margin: 6px 0 4px; color: #444; }

/* Action Bar */
.action-bar { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 10px; align-items: center; }
.btn {
  padding: 6px 12px; border: 1px solid #d6d8db; border-radius: 5px;
  background: #fff; cursor: pointer; font-size: 12px; font-weight: 500; transition: all 0.15s;
}
.btn:hover:not(:disabled) { background: #eef1f5; }
.btn:disabled { opacity: 0.45; cursor: not-allowed; }
.btn.active { background: #3b7ddd; color: #fff; border-color: #3b7ddd; }
.btn-primary { background: #3b7ddd; color: #fff; border-color: #3b7ddd; }
.btn-sm { padding: 2px 8px; font-size: 11px; border: 1px solid #d6d8db; border-radius: 3px; background: #fff; cursor: pointer; }
.btn-sm:hover:not(:disabled) { background: #eef1f5; }
.btn-xs { padding: 1px 6px; font-size: 10px; border: 1px solid #d6d8db; border-radius: 3px; background: #fff; cursor: pointer; }
.btn-xs.del { background: #ffeaea; border-color: #e74c3c; color: #c0392b; }
.btn-xs.del:hover { background: #ffd4d4; }
.btn-sep { width: 1px; height: 22px; background: #d6d8db; margin: 0 4px; }
.btn-report { background: #f0faf4; border-color: #27ae60; color: #155724; }

/* Mode Badge */
.mode-badge {
  padding: 5px 12px; border-radius: 4px; font-size: 12px; font-weight: 600; margin-bottom: 8px;
}
.mode-badge.edit { background: #e3f0ff; color: #3b7ddd; border: 1px solid #3b7ddd; }
.mode-badge.preview-original, .mode-badge.preview-compressed { background: #fff3cd; color: #856404; border: 1px solid #e67e22; }

/* Editor Layout */
.editor-layout { display: flex; gap: 8px; height: calc(100vh - 220px); min-height: 500px; }

/* Asset Sidebar */
.asset-sidebar {
  width: 190px; min-width: 170px; background: #fff; border: 1px solid #e8ecf2;
  border-radius: 6px; padding: 8px; overflow-y: auto; display: flex; flex-direction: column;
}
.asset-grid-side { display: flex; flex-direction: column; gap: 4px; }
.asset-card-mini {
  display: flex; align-items: center; gap: 6px; padding: 5px 6px;
  border: 1px solid #e8ecf2; border-radius: 5px; background: #fafbfc;
  cursor: grab; transition: all 0.12s; font-size: 11px;
}
.asset-card-mini:hover { border-color: #3b7ddd; background: #eef5ff; }
.asset-card-mini.is-failed { border-color: #e74c3c; background: #fff5f5; }
.card-icon { font-size: 22px; min-width: 28px; text-align: center; }
.card-info { flex: 1; min-width: 0; }
.card-name { font-weight: 700; font-size: 12px; color: #1a1a2e; }
.card-meta-sm { font-size: 10px; color: #888; }
.card-zones { min-width: 60px; }
.zone-mini { font-size: 10px; padding: 1px 2px; border: 1px solid #d6d8db; border-radius: 3px; width: 100%; }

/* Canvas Area */
.canvas-area {
  flex: 1; position: relative; background: #1a1d23; border-radius: 6px;
  overflow: hidden; border: 1px solid #333;
}
.canvas-container { width: 100%; height: 100%; }
.drag-hint {
  position: absolute; top: 10px; left: 50%; transform: translateX(-50%);
  background: rgba(59,125,221,0.9); color: #fff; padding: 6px 16px;
  border-radius: 4px; font-size: 13px; font-weight: 600; pointer-events: none; z-index: 10;
}
.preview-label-floating {
  position: absolute; top: 10px; right: 10px;
  background: rgba(230,126,34,0.9); color: #fff; padding: 4px 12px;
  border-radius: 4px; font-size: 12px; z-index: 10;
}
.canvas-empty {
  position: absolute; top: 50%; left: 50%; transform: translate(-50%,-50%);
  color: #6c7a89; font-size: 15px; text-align: center; pointer-events: none;
}

/* Right Panels */
.right-panels {
  width: 280px; min-width: 260px; display: flex; flex-direction: column; gap: 6px; overflow-y: auto;
}
.panel-box {
  background: #fff; border: 1px solid #e8ecf2; border-radius: 6px; padding: 8px 10px;
}

/* Instance List */
.inst-list { max-height: 180px; overflow-y: auto; display: flex; flex-direction: column; gap: 2px; }
.inst-row {
  display: flex; align-items: center; gap: 5px; padding: 3px 5px; border-radius: 3px;
  background: #f8f9fa; font-size: 11px; cursor: pointer; transition: background 0.1s;
}
.inst-row:hover { background: #eef1f5; }
.inst-row.selected { background: #e3f0ff; border: 1px solid #3b7ddd; }
.inst-id { font-weight: 700; color: #3b7ddd; min-width: 70px; font-size: 10px; }
.inst-name { min-width: 60px; }
.inst-zone { color: #e67e22; font-size: 10px; }
.inst-pos-sm { color: #aaa; font-size: 9px; margin-left: auto; }

/* Position Editor */
.pos-editor { margin-top: 6px; padding: 6px 8px; background: #f8f9fa; border-radius: 4px; }
.pos-row { display: flex; gap: 6px; margin-bottom: 4px; align-items: center; }
.pos-row label { font-size: 11px; color: #555; display: flex; align-items: center; gap: 2px; }
.pos-inp { width: 55px; padding: 2px 3px; font-size: 11px; border: 1px solid #d6d8db; border-radius: 3px; }
.pos-sel { font-size: 11px; padding: 2px 3px; border: 1px solid #d6d8db; border-radius: 3px; }

/* Transform tool mode buttons */
.tool-mode-row { display: flex; gap: 4px; align-items: center; margin-bottom: 6px; }
.tool-mode-row .btn-xs { padding: 2px 8px; font-size: 10px; border: 1px solid #d6d8db; border-radius: 3px; background: #fff; cursor: pointer; }
.tool-mode-row .btn-xs.active { background: #3b7ddd; color: #fff; border-color: #3b7ddd; }
.tool-mode-row .btn-xs:hover:not(.active) { background: #eef5ff; }

/* Connection Form */
.conn-form { display: flex; flex-direction: column; gap: 4px; }
.conn-form select { font-size: 11px; padding: 2px 4px; border: 1px solid #d6d8db; border-radius: 3px; }
.conn-result { font-size: 11px; padding: 3px 6px; border-radius: 3px; }
.conn-result.ok { background: #d4edda; color: #155724; }
.conn-result.fail { background: #f8d7da; color: #721c24; }
.conn-list { max-height: 120px; overflow-y: auto; margin-top: 4px; }
.conn-item { display: flex; align-items: center; gap: 4px; padding: 2px 4px; background: #f8f9fa; border-radius: 3px; font-size: 10px; }
.c-id { font-weight: 700; color: #3b7ddd; }
.c-path { flex:1; font-family: monospace; font-size: 10px; }
.c-type { font-weight: 600; font-size: 10px; }

/* Log */
.log-bar { margin-top: 8px; background: #1a1a2e; color: #a0aec0; padding: 4px 8px; border-radius: 4px; font-size: 11px; font-family: monospace; max-height: 80px; overflow-y: auto; }
.log-line { padding: 1px 0; }
.log-line.success { color: #27ae60; }
.log-line.error { color: #e74c3c; }
.log-line.warn { color: #e67e22; }

/* Error */
.error-box { background: #ffeaea; color: #c0392b; padding: 10px 14px; border-radius: 6px; font-size: 13px; margin-top: 6px; }

/* Report */
.report-status { padding: 8px 12px; border-radius: 5px; margin-bottom: 8px; font-size: 13px; font-weight: 600; }
.report-status.success { background: #d4edda; color: #155724; }
.report-status.error { background: #f8d7da; color: #721c24; }
</style>
