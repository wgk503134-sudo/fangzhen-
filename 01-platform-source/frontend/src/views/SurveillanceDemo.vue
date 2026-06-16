<template>
  <div class="surv-page">
    <!-- Title Bar -->
    <div class="surv-titlebar">
      <h1>📹 视频监控实训系统 3D 联动演示场景</h1>
      <div class="surv-badges">
        <span class="badge badge-online">系统运行中</span>
        <span class="badge badge-info">{{ deviceList.length }} 设备 · {{ cableList.length }} 链路</span>
      </div>
    </div>

    <div class="surv-main">
      <!-- 3D Canvas -->
      <div class="surv-canvas-wrap">
        <div ref="canvasContainer" class="surv-canvas"></div>
        <div class="surv-overlay-hint" v-if="!selectedDeviceId">👆 点击场景中的设备查看详情</div>
      </div>

      <!-- Right Panel -->
      <div class="surv-right">
        <!-- Device Detail -->
        <div class="panel-box" v-if="selectedDevice">
          <h3>📋 设备详情</h3>
          <div class="detail-grid">
            <div class="dg-row"><label>名称</label><span>{{ selectedDevice.name }}</span></div>
            <div class="dg-row"><label>类型</label><span>{{ selectedDevice.type }}</span></div>
            <div class="dg-row"><label>系统</label><span>{{ selectedDevice.system }}</span></div>
            <div class="dg-row"><label>IP</label><span class="mono">{{ selectedDevice.ip }}</span></div>
            <div class="dg-row"><label>状态</label><span class="status-ok">● {{ selectedDevice.status }}</span></div>
            <div class="dg-row full"><label>说明</label><span>{{ selectedDevice.description }}</span></div>
            <div class="dg-row full"><label>关联设备</label>
              <span v-for="rid in selectedDevice.relatedIds" :key="rid" class="related-chip" @click="selectById(rid)">
                {{ deviceMap[rid]?.name || rid }}
              </span>
            </div>
          </div>
        </div>
        <div class="panel-box" v-else>
          <h3>📋 设备详情</h3>
          <p class="muted">点击 3D 场景中的设备查看详情</p>
        </div>

        <!-- Demo Buttons -->
        <div class="panel-box">
          <h3>🎬 联动演示</h3>
          <button class="demo-btn video-wall" @click="demoVideoWall" :disabled="demoRunning">
            📺 视频上墙演示
          </button>
          <button class="demo-btn ptz" @click="demoPtzControl" :disabled="demoRunning">
            🎮 云台控制演示
          </button>
          <button class="demo-btn cloud" @click="demoCloudTraining" :disabled="demoRunning">
            ☁️ 云端实训演示
          </button>
          <button class="demo-btn reset" @click="resetAll">
            🔄 重置场景
          </button>
        </div>

        <!-- Event Log -->
        <div class="panel-box log-box">
          <h3>📝 事件日志 <button class="log-clear" @click="eventLog=[]">清空</button></h3>
          <div class="log-list" ref="logList">
            <div v-for="(e,i) in eventLog" :key="i" class="log-entry" :class="e.type">
              <span class="log-time">{{ e.time }}</span>
              <span class="log-icon">{{ e.type==='success'?'✅':e.type==='info'?'ℹ️':e.type==='warn'?'⚠️':'❌' }}</span>
              <span>{{ e.msg }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js'

// ============================================================
// Device mock data
// ============================================================
const DEVICE_DATA = [
  { id:'tvwall-01', name:'电视墙', type:'显示设备', system:'视频监控实训系统', ip:'192.168.1.1', status:'在线', description:'4×3 拼接大屏，显示监控画面和虚拟电视墙软件界面，支持画面分割和联动切换。', relatedIds:['decoder-01','laptop-tvwall-01'] },
  { id:'decoder-01', name:'解码器', type:'解码设备', system:'视频监控实训系统', ip:'192.168.1.2', status:'在线', description:'接收网络视频流，解码输出 HDMI 信号到电视墙。支持 H.264/H.265 解码，最大 16 路同时解码。', relatedIds:['tvwall-01','switch-01'] },
  { id:'switch-01', name:'核心交换机', type:'网络设备', system:'视频监控实训系统', ip:'192.168.1.10', status:'在线', description:'负责摄像机、解码器、控制键盘、实训电脑之间的数据交换与 PoE 供电。', relatedIds:['camera-ptz-01','camera-box-01','decoder-01','keyboard-01','laptop-01','laptop-tvwall-01'] },
  { id:'keyboard-01', name:'实物网络键盘', type:'控制设备', system:'视频监控实训系统', ip:'192.168.1.20', status:'在线', description:'带摇杆、按键和 LCD 小屏幕的专业控制键盘，用于控制摄像机云台转动和电视墙画面切换。', relatedIds:['switch-01','camera-ptz-01'] },
  { id:'camera-ptz-01', name:'高速球摄像机', type:'采集设备', system:'视频监控实训系统', ip:'192.168.1.30', status:'在线', description:'室外高速球机，支持 360° 云台旋转、光学变焦、红外夜视。响应键盘 PTZ 控制指令。', relatedIds:['switch-01','keyboard-01'] },
  { id:'camera-box-01', name:'普通摄像机', type:'采集设备', system:'视频监控实训系统', ip:'192.168.1.31', status:'在线', description:'枪型网络摄像机，固定视角，支持 PoE 供电和 H.265 编码。视频流接入电视墙。', relatedIds:['switch-01'] },
  { id:'laptop-01', name:'操作笔记本电脑', type:'终端设备', system:'视频监控实训系统', ip:'192.168.1.40', status:'在线', description:'运行控制平台界面，用于执行实训任务、操作设备联动、查看系统状态。', relatedIds:['switch-01','cloud-01'] },
  { id:'laptop-tvwall-01', name:'虚拟电视墙显示电脑', type:'终端设备', system:'视频监控实训系统', ip:'192.168.1.41', status:'在线', description:'运行虚拟电视墙软件，模拟多画面监控显示，支持画面布局自定义。', relatedIds:['switch-01','tvwall-01'] },
  { id:'cloud-01', name:'云服务器', type:'云端服务', system:'视频监控实训系统', ip:'10.0.0.1', status:'在线', description:'部署平台服务和实训任务，存储学生操作数据，提供远程管理、能力验证功能。', relatedIds:['laptop-01'] },
]

const CABLE_DATA = [
  { id:'c-01', src:'camera-ptz-01', tgt:'switch-01', type:'network', label:'网络链路' },
  { id:'c-02', src:'camera-box-01', tgt:'switch-01', type:'network', label:'网络链路' },
  { id:'c-03', src:'keyboard-01', tgt:'switch-01', type:'control', label:'云台控制' },
  { id:'c-04', src:'laptop-01', tgt:'switch-01', type:'network', label:'网络链路' },
  { id:'c-05', src:'laptop-tvwall-01', tgt:'switch-01', type:'network', label:'网络链路' },
  { id:'c-06', src:'switch-01', tgt:'decoder-01', type:'network', label:'视频流' },
  { id:'c-07', src:'decoder-01', tgt:'tvwall-01', type:'hdmi', label:'HDMI 输出' },
  { id:'c-08', src:'laptop-01', tgt:'cloud-01', type:'cloud', label:'云端同步' },
]

const DEVICE_LAYOUT = {
  'tvwall-01':       { x:-4, y:1.2, z:0 },
  'decoder-01':      { x:-2.2, y:0.4, z:0 },
  'switch-01':       { x:0, y:0.15, z:0 },
  'keyboard-01':     { x:1.2, y:1.7, z:-0.8 },
  'camera-ptz-01':   { x:3.5, y:2.0, z:-1.2 },
  'camera-box-01':   { x:3.2, y:0.8, z:1.0 },
  'laptop-01':       { x:0.8, y:0, z:2.0 },
  'laptop-tvwall-01':{ x:-1.2, y:0, z:2.0 },
  'cloud-01':        { x:-3.5, y:3.0, z:-1.5 },
}

// ============================================================
// Scene state
// ============================================================
let scene, camera, renderer, labelRenderer, controls, raycaster, mouse
let animationId
let deviceMap3D = {}   // id -> THREE.Group
let cableMap3D = {}    // id -> THREE.Group
let cableDataMap = {}  // id -> cable data
let tvWallScreens = [] // Mesh refs for TV wall screens
let ptzBody = null
let ambientLight, dirLight, pointLight

export default {
  name: 'SurveillanceDemo',
  data() {
    return {
      deviceList: DEVICE_DATA,
      cableList: CABLE_DATA,
      deviceMap: Object.fromEntries(DEVICE_DATA.map(d=>[d.id,d])),
      selectedDeviceId: null,
      eventLog: [],
      demoRunning: false,
    }
  },
  computed: {
    selectedDevice() { return this.deviceList.find(d=>d.id===this.selectedDeviceId) || null }
  },
  mounted() {
    this.addLog('系统初始化完成，等待交互...', 'success')
    initScene(this)
  },
  beforeUnmount() { disposeAll() },
  methods: {
    addLog(msg, type='info') {
      const t = new Date().toLocaleTimeString()
      this.eventLog.unshift({ time:t, msg, type })
      if (this.eventLog.length > 200) this.eventLog.pop()
      this.$nextTick(() => {
        const el = this.$refs.logList; if (el) el.scrollTop = 0
      })
    },
    selectById(id) {
      this.selectedDeviceId = id
      highlightDevice(id)
      // Fly camera to device
      const grp = deviceMap3D[id]
      if (grp && controls) {
        const p = grp.position.clone()
        controls.target.lerp(p, 0.5)
      }
    },
    resetAll() {
      this.selectedDeviceId = null
      this.demoRunning = false
      this.eventLog = []
      // Clear all highlights
      for (const id of Object.keys(deviceMap3D)) unhighlightDevice(id)
      for (const id of Object.keys(cableMap3D)) setCableGlow(id, false)
      for (const scr of tvWallScreens) scr.material.emissive.set(0x000000)
      // Reset PTZ rotation
      if (ptzBody) ptzBody.rotation.y = 0
      // Reset camera
      if (controls) {
        controls.target.set(0, 1, 0)
        camera.position.set(7, 5, 8)
        camera.lookAt(0, 1, 0)
      }
      this.addLog('场景已重置', 'info')
    },

    // ===== Demo functions =====
    async demoVideoWall() {
      this.demoRunning = true
      this.addLog('=== 开始：视频上墙演示 ===', 'info')
      const ids = ['camera-box-01','camera-ptz-01','switch-01','decoder-01','tvwall-01']
      const cables = ['c-01','c-02','c-06','c-07']
      for (const id of ids) highlightDevice(id)
      for (const cid of cables) setCableGlow(cid, true)
      await sleep(600)
      this.addLog('摄像机视频流接入交换机', 'success')
      await sleep(800)
      this.addLog('交换机转发视频流到解码器', 'success')
      await sleep(800)
      this.addLog('解码器解码输出 HDMI 信号', 'success')
      // TV wall screens glow
      for (const scr of tvWallScreens) scr.material.emissive.set(0x224488)
      await sleep(600)
      for (const scr of tvWallScreens) scr.material.emissive.set(0x3366cc)
      this.addLog('电视墙显示成功：多画面监控已上墙', 'success')
      await sleep(2000)
      for (const id of ids) unhighlightDevice(id)
      for (const cid of cables) setCableGlow(cid, false)
      for (const scr of tvWallScreens) scr.material.emissive.set(0x000000)
      this.addLog('=== 视频上墙演示完成 ===', 'success')
      this.demoRunning = false
    },
    async demoPtzControl() {
      this.demoRunning = true
      this.addLog('=== 开始：云台控制演示 ===', 'info')
      const ids = ['keyboard-01','switch-01','camera-ptz-01']
      const cables = ['c-03','c-01']
      for (const id of ids) highlightDevice(id)
      for (const cid of cables) setCableGlow(cid, true)
      await sleep(600)
      this.addLog('网络键盘发送 PTZ 控制指令', 'success')
      await sleep(800)
      this.addLog('交换机转发控制信号到高速球', 'success')
      // PTZ rotation animation
      if (ptzBody) {
        const start = performance.now()
        const animatePtz = () => {
          const elapsed = (performance.now() - start) / 1000
          if (elapsed > 3) { ptzBody.rotation.y = 0; return }
          ptzBody.rotation.y = Math.sin(elapsed * 3) * 0.8
          requestAnimationFrame(animatePtz)
        }
        animatePtz()
      }
      this.addLog('高速球摄像机响应云台控制：水平旋转中', 'success')
      await sleep(3000)
      for (const id of ids) unhighlightDevice(id)
      for (const cid of cables) setCableGlow(cid, false)
      this.addLog('=== 云台控制演示完成 ===', 'success')
      this.demoRunning = false
    },
    async demoCloudTraining() {
      this.demoRunning = true
      this.addLog('=== 开始：云端实训演示 ===', 'info')
      const ids = ['laptop-01','cloud-01']
      for (const id of ids) highlightDevice(id)
      setCableGlow('c-08', true)
      await sleep(600)
      this.addLog('学生登录实训平台，开始实训任务', 'success')
      await sleep(800)
      this.addLog('操作数据实时上传云端服务器', 'success')
      await sleep(800)
      this.addLog('云端记录实训过程，生成操作日志', 'info')
      await sleep(600)
      this.addLog('实训完成：能力验证通过 ✓', 'success')
      await sleep(1500)
      for (const id of ids) unhighlightDevice(id)
      setCableGlow('c-08', false)
      this.addLog('=== 云端实训演示完成 ===', 'success')
      this.demoRunning = false
    }
  }
}

function sleep(ms) { return new Promise(r=>setTimeout(r,ms)) }

// ==================================================================
// Three.js Init
// ==================================================================
function initScene(vm) {
  const container = vm.$refs.canvasContainer
  if (!container) return
  const w = container.clientWidth; const h = container.clientHeight || 580

  // Scene
  scene = new THREE.Scene()
  scene.background = new THREE.Color(0x0d1117)
  scene.fog = new THREE.Fog(0x0d1117, 12, 40)

  // Lights
  ambientLight = new THREE.AmbientLight(0x334466, 0.9); scene.add(ambientLight)
  const hemi = new THREE.HemisphereLight(0x8899cc, 0x223344, 0.6); scene.add(hemi)
  dirLight = new THREE.DirectionalLight(0xffffff, 1.2); dirLight.position.set(8, 10, 6); scene.add(dirLight)
  pointLight = new THREE.PointLight(0x4488ff, 30, 15); pointLight.position.set(0, 3, 4); scene.add(pointLight)

  // Platform / floor
  const floorGeo = new THREE.PlaneGeometry(14, 10)
  const floorMat = new THREE.MeshStandardMaterial({ color:0x1a1d25, roughness:0.3, metalness:0.7 })
  const floor = new THREE.Mesh(floorGeo, floorMat); floor.rotation.x = -Math.PI/2; floor.position.y = -1.8; scene.add(floor)
  // Grid lines on platform
  const grid = new THREE.GridHelper(12, 24, 0x334466, 0x1a2a3a); grid.position.y = -1.78; scene.add(grid)

  // Camera
  camera = new THREE.PerspectiveCamera(50, w/Math.max(h,1), 0.1, 60)
  camera.position.set(7, 5, 8); camera.lookAt(0, 1, 0)

  // Renderer
  renderer = new THREE.WebGLRenderer({ antialias:true })
  renderer.setSize(w, h); renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.shadowMap.enabled = true
  container.appendChild(renderer.domElement)

  // Label renderer
  labelRenderer = new CSS2DRenderer()
  labelRenderer.setSize(w, h); labelRenderer.domElement.style.position = 'absolute'
  labelRenderer.domElement.style.top = '0'; labelRenderer.domElement.style.pointerEvents = 'none'
  container.appendChild(labelRenderer.domElement)

  // Controls
  controls = new OrbitControls(camera, renderer.domElement)
  controls.target.set(0, 1, 0); controls.enableDamping = true; controls.dampingFactor = 0.1
  controls.maxPolarAngle = Math.PI * 0.7; controls.update()

  // Raycaster
  raycaster = new THREE.Raycaster(); mouse = new THREE.Vector2()
  renderer.domElement.addEventListener('click', (e) => onCanvasClick(e, vm, container))

  // Build scene
  buildAllDevices()
  buildAllCables()

  window.addEventListener('resize', () => onResize(container))
  animate()
}

// ==================================================================
// Device builders
// ==================================================================
const M_BLACK = new THREE.MeshStandardMaterial({color:0x1a1c20,roughness:0.4,metalness:0.6})
const M_DARK_GRAY = new THREE.MeshStandardMaterial({color:0x2d3038,roughness:0.35,metalness:0.7})
const M_LIGHT_GRAY = new THREE.MeshStandardMaterial({color:0x667788,roughness:0.4,metalness:0.4})
const M_BLUE = new THREE.MeshStandardMaterial({color:0x3366cc,roughness:0.3,metalness:0.2})
const M_ORANGE = new THREE.MeshStandardMaterial({color:0xe67e22,roughness:0.3,metalness:0.2})
const M_GREEN = new THREE.MeshStandardMaterial({color:0x27ae60,roughness:0.3,metalness:0.3})
const M_WHITE = new THREE.MeshStandardMaterial({color:0xe8e9eb,roughness:0.3,metalness:0.05})
const M_SCREEN_OFF = new THREE.MeshStandardMaterial({color:0x111522,roughness:0.1,metalness:0.9,emissive:0x000000})
const M_RED = new THREE.MeshStandardMaterial({color:0xe74c3c,roughness:0.3,metalness:0.2})
const M_PURPLE = new THREE.MeshStandardMaterial({color:0x8e44ad,roughness:0.3,metalness:0.2})

function addLabel(group, text, y) {
  const div = document.createElement('div')
  div.textContent = text; div.style.cssText = 'color:#8899bb;font-size:9px;font-weight:600;background:rgba(13,17,23,0.85);padding:2px 8px;border-radius:3px;white-space:nowrap;pointer-events:none'
  const label = new CSS2DObject(div); label.position.set(0, y||0.6, 0); group.add(label)
}

function addBase(group, color) {
  const geo = new THREE.CylinderGeometry(0.15, 0.18, 0.06, 16)
  const mat = new THREE.MeshStandardMaterial({color,roughness:0.3,metalness:0.7})
  const base = new THREE.Mesh(geo, mat); base.position.y = -0.03; group.add(base)
}

function boxMesh(w,h,d,mat,pos) {
  const geo = new THREE.BoxGeometry(w,h,d); const m = new THREE.Mesh(geo,mat); if(pos)m.position.set(pos[0],pos[1],pos[2]); return m
}

function cylMesh(r,h,mat,pos) {
  const geo = new THREE.CylinderGeometry(r,r,h,24); const m = new THREE.Mesh(geo,mat); if(pos)m.position.set(pos[0],pos[1],pos[2]); return m
}

function sphereMesh(r,mat,pos) {
  const geo = new THREE.SphereGeometry(r,16,12); const m = new THREE.Mesh(geo,mat); if(pos)m.position.set(pos[0],pos[1],pos[2]); return m
}

function buildTVWall() {
  const g = new THREE.Group(); g.name = 'tvwall-01'
  const pos = DEVICE_LAYOUT['tvwall-01']; g.position.set(pos.x, pos.y, pos.z)
  // Frame
  g.add(boxMesh(2.4,1.6,0.08,M_DARK_GRAY,[0,0.8,0]))
  // 4x3 screens
  tvWallScreens = []
  for (let row=0;row<3;row++) {
    for (let col=0;col<4;col++) {
      const sx = -0.75 + col*0.5, sy = 0.55 + (2-row)*0.52
      const scr = boxMesh(0.48,0.48,0.01,M_SCREEN_OFF,[sx,sy,0.04])
      scr.name = `screen_${row}_${col}`; g.add(scr); tvWallScreens.push(scr)
    }
  }
  // Stand
  g.add(boxMesh(2.6,0.06,0.3,M_DARK_GRAY,[0,0,0]))
  g.add(boxMesh(0.3,0.5,0.3,M_DARK_GRAY,[-1,0.25,0]))
  g.add(boxMesh(0.3,0.5,0.3,M_DARK_GRAY,[1,0.25,0]))
  addLabel(g, '电视墙', 1.7)
  addBase(g, 0x334466)
  scene.add(g); deviceMap3D['tvwall-01'] = g
}

function buildDecoder() {
  const g = new THREE.Group(); g.name = 'decoder-01'
  const pos = DEVICE_LAYOUT['decoder-01']; g.position.set(pos.x, pos.y, pos.z)
  g.add(boxMesh(0.35,0.06,0.22,M_BLACK,[0,0.03,0]))
  // Front panel
  g.add(boxMesh(0.34,0.05,0.005,M_DARK_GRAY,[0,0.04,0.11]))
  // LEDs
  for (let i=0;i<6;i++) g.add(sphereMesh(0.006,M_GREEN,[-0.12+i*0.048,0.06,0.11]))
  // HDMI port
  g.add(boxMesh(0.03,0.015,0.005,M_ORANGE,[-0.1,0.04,0.11]))
  // Network port
  g.add(boxMesh(0.03,0.015,0.005,M_BLUE,[0.1,0.04,0.11]))
  addLabel(g, '解码器', 0.15)
  addBase(g, 0x445566)
  scene.add(g); deviceMap3D['decoder-01'] = g
}

function buildSwitch() {
  const g = new THREE.Group(); g.name = 'switch-01'
  const pos = DEVICE_LAYOUT['switch-01']; g.position.set(pos.x, pos.y, pos.z)
  g.add(boxMesh(0.28,0.04,0.15,M_BLACK,[0,0.02,0]))
  // Front panel ports
  for (let i=0;i<8;i++) g.add(boxMesh(0.015,0.008,0.003,M_BLUE,[-0.10+i*0.028,0.04,0.075]))
  // LEDs
  for (let i=0;i<8;i++) g.add(sphereMesh(0.002,M_GREEN,[-0.10+i*0.028,0.045,0.078]))
  addLabel(g, '核心交换机', 0.12)
  addBase(g, 0x445566)
  scene.add(g); deviceMap3D['switch-01'] = g
}

function buildKeyboard() {
  const g = new THREE.Group(); g.name = 'keyboard-01'
  const pos = DEVICE_LAYOUT['keyboard-01']; g.position.set(pos.x, pos.y, pos.z)
  g.add(boxMesh(0.22,0.04,0.16,M_DARK_GRAY,[0,0.02,0]))
  // Joystick
  g.add(cylMesh(0.012,0.05,M_DARK_GRAY,[0.06,0.06,0]))
  g.add(sphereMesh(0.016,M_BLACK,[0.06,0.09,0]))
  // Small LCD
  g.add(boxMesh(0.08,0.025,0.003,M_SCREEN_OFF,[-0.04,0.06,0.08]))
  // Buttons
  for (let i=0;i<8;i++) {
    g.add(boxMesh(0.01,0.006,0.003,M_LIGHT_GRAY,[-0.06+i*0.015,0.04,0.085]))
  }
  addLabel(g, '网络键盘', 0.18)
  addBase(g, 0x445566)
  scene.add(g); deviceMap3D['keyboard-01'] = g
}

function buildPTZ() {
  const g = new THREE.Group(); g.name = 'camera-ptz-01'
  const pos = DEVICE_LAYOUT['camera-ptz-01']; g.position.set(pos.x, pos.y, pos.z)
  // Pole
  g.add(cylMesh(0.025,0.6,M_DARK_GRAY,[0,0.3,0]))
  // Base
  g.add(cylMesh(0.06,0.04,M_DARK_GRAY,[0,0.02,0]))
  // PTZ body
  ptzBody = new THREE.Group(); ptzBody.name = 'ptz_body'
  // Dome housing
  ptzBody.add(cylMesh(0.05,0.08,M_LIGHT_GRAY,[0,0.04,0]))
  // Lens
  ptzBody.add(sphereMesh(0.03,M_BLACK,[0,0.06,0.05]))
  ptzBody.position.set(0,0.62,0); g.add(ptzBody)
  addLabel(g, '高速球', 0.8)
  scene.add(g); deviceMap3D['camera-ptz-01'] = g
}

function buildBoxCamera() {
  const g = new THREE.Group(); g.name = 'camera-box-01'
  const pos = DEVICE_LAYOUT['camera-box-01']; g.position.set(pos.x, pos.y, pos.z)
  // Bracket
  g.add(boxMesh(0.04,0.04,0.03,M_DARK_GRAY,[0,0.1,0.08]))
  g.add(cylMesh(0.015,0.05,M_DARK_GRAY,[0,0.12,0.08]))
  // Camera body
  g.add(boxMesh(0.12,0.05,0.06,M_LIGHT_GRAY,[0,0.15,0.08]))
  // Lens
  g.add(cylMesh(0.02,0.025,M_BLACK,[0,0.15,0.11]))
  addLabel(g, '普通枪机', 0.3)
  scene.add(g); deviceMap3D['camera-box-01'] = g
}

function buildLaptop(name, id, posKey) {
  const g = new THREE.Group(); g.name = id
  const pos = DEVICE_LAYOUT[posKey]; g.position.set(pos.x, pos.y, pos.z)
  // Base
  g.add(boxMesh(0.18,0.015,0.12,M_DARK_GRAY,[0,0.008,0]))
  // Screen
  const scr = boxMesh(0.18,0.12,0.006,M_SCREEN_OFF,[0,0.08,-0.06])
  scr.rotation.x = -0.3; g.add(scr)
  // Keyboard area
  g.add(boxMesh(0.16,0.003,0.10,M_LIGHT_GRAY,[0,0.01,0.04]))
  addLabel(g, name, 0.22)
  addBase(g, 0x556677)
  scene.add(g); deviceMap3D[id] = g
}

function buildCloud() {
  const g = new THREE.Group(); g.name = 'cloud-01'
  const pos = DEVICE_LAYOUT['cloud-01']; g.position.set(pos.x, pos.y, pos.z)
  // Server rack
  g.add(boxMesh(0.35,0.4,0.5,M_DARK_GRAY,[0,0.2,0]))
  // Rack slots
  for (let i=0;i<5;i++) {
    g.add(boxMesh(0.32,0.05,0.48,M_BLACK,[0,0.05+i*0.08,0.005]))
  }
  // Cloud icon bars
  for (let i=0;i<3;i++) {
    g.add(boxMesh(0.12+i*0.06,0.02,0.06,M_BLUE,[0,0.45+i*0.02,0.28]))
  }
  // Blinking LED
  const led = sphereMesh(0.015,M_GREEN,[0.15,0.38,0.25])
  led.name = 'cloud_led'; g.add(led)
  addLabel(g, '云服务器', 0.5)
  scene.add(g); deviceMap3D['cloud-01'] = g
}

function buildAllDevices() {
  buildTVWall(); buildDecoder(); buildSwitch(); buildKeyboard()
  buildPTZ(); buildBoxCamera()
  buildLaptop('操作笔记本','laptop-01','laptop-01')
  buildLaptop('电视墙电脑','laptop-tvwall-01','laptop-tvwall-01')
  buildCloud()
}

// ==================================================================
// Cable builders
// ==================================================================
const CABLE_COLORS = {
  network: 0x3b7ddd, hdmi: 0x27ae60, control: 0xf39c12, cloud: 0x9b59b6
}
const CABLE_COLORS_HEX = {
  network: '#3b7ddd', hdmi: '#27ae60', control: '#f39c12', cloud: '#9b59b6'
}

function buildCable(srcId, tgtId, type, label) {
  const srcG = deviceMap3D[srcId]; const tgtG = deviceMap3D[tgtId]
  if (!srcG || !tgtG) return

  const sp = srcG.position.clone(); const tp = tgtG.position.clone()
  const mid = new THREE.Vector3((sp.x+tp.x)/2, Math.max(sp.y,tp.y)+0.3, (sp.z+tp.z)/2)

  const curve = new THREE.QuadraticBezierCurve3(sp, mid, tp)
  const points = curve.getPoints(30)
  const geo = new THREE.BufferGeometry().setFromPoints(points)

  const color = CABLE_COLORS[type] || 0x888888
  const mat = new THREE.LineBasicMaterial({ color, linewidth:1, transparent:true, opacity:0.7 })
  // Emissive tube approximation
  const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.012, 8, false)
  const tubeMat = new THREE.MeshStandardMaterial({ color, roughness:0.3, metalness:0.2, emissive:color, emissiveIntensity:0.3 })
  const tube = new THREE.Mesh(tubeGeo, tubeMat)

  const grp = new THREE.Group(); grp.name = `cable_${srcId}_${tgtId}`; grp.add(tube)
  // Label
  const div = document.createElement('div')
  div.textContent = label; div.style.cssText = `color:${CABLE_COLORS_HEX[type]||'#888'};font-size:8px;font-weight:700;background:rgba(13,17,23,0.9);padding:1px 6px;border-radius:2px;white-space:nowrap`
  const lbl = new CSS2DObject(div); lbl.position.copy(mid); grp.add(lbl)
  scene.add(grp)
  return grp
}

function buildAllCables() {
  for (const c of CABLE_DATA) {
    const grp = buildCable(c.src, c.tgt, c.type, c.label)
    if (grp) cableMap3D[c.id] = grp
    cableDataMap[c.id] = c
  }
}

// ==================================================================
// Interaction
// ==================================================================
function onCanvasClick(e, vm, container) {
  const rect = container.getBoundingClientRect()
  mouse.x = ((e.clientX-rect.left)/rect.width)*2-1
  mouse.y = -((e.clientY-rect.top)/rect.height)*2+1
  raycaster.setFromCamera(mouse, camera)

  // Build target list from device groups
  const targets = []
  for (const [id, grp] of Object.entries(deviceMap3D)) {
    grp.traverse(child => { if (child.isMesh) targets.push(child) })
  }
  const hits = raycaster.intersectObjects(targets, false)
  if (hits.length > 0) {
    let obj = hits[0].object
    while (obj && !deviceMap3D[obj.name] && obj.parent) obj = obj.parent
    const devId = obj ? obj.name : null
    if (devId && deviceMap3D[devId]) {
      vm.selectById(devId)
      return
    }
  }
  // Clicked empty space
  vm.selectedDeviceId = null
  for (const id of Object.keys(deviceMap3D)) unhighlightDevice(id)
}

// ==================================================================
// Highlight helpers
// ==================================================================
function highlightDevice(id) {
  const g = deviceMap3D[id]; if (!g) return
  g.traverse(child => {
    if (child.isMesh && child.material.emissive) {
      child.userData._origEmissive = child.material.emissive.getHex()
      child.userData._origEmissiveIntensity = child.material.emissiveIntensity
      child.material.emissive = new THREE.Color(0x4488ff)
      child.material.emissiveIntensity = 0.6
    }
  })
}
function unhighlightDevice(id) {
  const g = deviceMap3D[id]; if (!g) return
  g.traverse(child => {
    if (child.isMesh && child.userData._origEmissive !== undefined) {
      child.material.emissive = new THREE.Color(child.userData._origEmissive)
      child.material.emissiveIntensity = child.userData._origEmissiveIntensity
      delete child.userData._origEmissive
      delete child.userData._origEmissiveIntensity
    }
  })
}
function setCableGlow(cid, on) {
  const grp = cableMap3D[cid]; if (!grp) return
  grp.traverse(child => {
    if (child.isMesh && child.material.emissiveIntensity !== undefined) {
      child.material.emissiveIntensity = on ? 1.2 : 0.3
      child.material.opacity = on ? 1.0 : 0.6
    }
  })
}

// ==================================================================
// Animate + Resize + Dispose
// ==================================================================
function animate() {
  animationId = requestAnimationFrame(animate)
  if (controls) controls.update()
  // Blinking cloud LED
  const cloudGrp = deviceMap3D['cloud-01']
  if (cloudGrp) {
    cloudGrp.traverse(child => {
      if (child.name === 'cloud_led') {
        child.material.emissiveIntensity = 0.5 + Math.sin(Date.now()*0.005)*0.5
      }
    })
  }
  if (renderer && scene && camera) renderer.render(scene, camera)
  if (labelRenderer) labelRenderer.render(scene, camera)
}

function onResize(container) {
  if (!renderer || !camera) return
  const w = container.clientWidth; const h = container.clientHeight || 580
  camera.aspect = w/Math.max(h,1); camera.updateProjectionMatrix()
  renderer.setSize(w,h); labelRenderer.setSize(w,h)
}

function disposeAll() {
  if (animationId) { cancelAnimationFrame(animationId); animationId=null }
  for (const [id,grp] of Object.entries(deviceMap3D)) {
    grp.traverse(c => { if(c.geometry)c.geometry.dispose(); if(c.material)c.material.dispose() })
    if(grp.parent)grp.parent.remove(grp)
  }
  for (const [id,grp] of Object.entries(cableMap3D)) {
    grp.traverse(c => { if(c.geometry)c.geometry.dispose(); if(c.material)c.material.dispose() })
    if(grp.parent)grp.parent.remove(grp)
  }
  deviceMap3D={}; cableMap3D={}; tvWallScreens=[]; ptzBody=null
  if(controls){controls.dispose();controls=null}
  if(renderer){renderer.dispose();if(renderer.domElement.parentNode)renderer.domElement.parentNode.removeChild(renderer.domElement);renderer=null}
  if(labelRenderer){if(labelRenderer.domElement.parentNode)labelRenderer.domElement.parentNode.removeChild(labelRenderer.domElement);labelRenderer=null}
  scene=null;camera=null
}
</script>

<style scoped>
.surv-page { display:flex;flex-direction:column;height:calc(100vh - 48px);margin:-24px -32px;background:#0d1117;color:#c9d1d9;font-family:system-ui,sans-serif }
.surv-titlebar {
  display:flex;align-items:center;justify-content:space-between;
  padding:10px 18px;background:#161b22;border-bottom:1px solid #30363d;
}
.surv-titlebar h1 { font-size:16px;margin:0;color:#58a6ff; }
.surv-badges { display:flex;gap:8px; }
.badge { padding:2px 10px;border-radius:10px;font-size:11px;font-weight:600; }
.badge-online { background:#23863622;color:#3fb950;border:1px solid #23863644; }
.badge-info { background:#1f6feb22;color:#58a6ff;border:1px solid #1f6feb44; }

.surv-main { display:flex;flex:1;overflow:hidden; }
.surv-canvas-wrap { flex:1;position:relative;min-width:0; }
.surv-canvas { width:100%;height:100%; }
.surv-overlay-hint {
  position:absolute;bottom:16px;left:50%;transform:translateX(-50%);
  color:#484f58;font-size:13px;pointer-events:none;background:rgba(22,27,34,0.9);
  padding:4px 16px;border-radius:6px;border:1px solid #30363d;
}

.surv-right {
  width:320px;min-width:280px;background:#161b22;border-left:1px solid #30363d;
  display:flex;flex-direction:column;overflow-y:auto;gap:8px;padding:10px;
}
.panel-box { background:#0d1117;border:1px solid #30363d;border-radius:8px;padding:12px; }
.panel-box h3 { font-size:13px;color:#8b949e;margin:0 0 10px;display:flex;justify-content:space-between;align-items:center }
.muted { color:#484f58;font-size:12px;text-align:center;padding:16px 0 }

.detail-grid { display:flex;flex-direction:column;gap:4px }
.dg-row { display:flex;justify-content:space-between;font-size:11px;padding:2px 0;border-bottom:1px solid #21262d }
.dg-row label { color:#8b949e;min-width:60px }
.dg-row span { color:#c9d1d9;text-align:right;max-width:220px;word-break:break-all }
.dg-row.full { flex-direction:column;gap:2px }
.dg-row.full span { text-align:left;max-width:100% }
.mono { font-family:'SF Mono',Consolas,monospace;font-size:10px;color:#58a6ff }
.status-ok { color:#3fb950!important;font-weight:700 }
.related-chip {
  display:inline-block;padding:1px 6px;margin:2px;border-radius:3px;
  background:#1f6feb22;color:#58a6ff;font-size:10px;cursor:pointer
}
.related-chip:hover { background:#1f6feb44 }

.demo-btn { width:100%;padding:7px 12px;margin-bottom:6px;border:1px solid #30363d;border-radius:6px;background:#21262d;color:#c9d1d9;cursor:pointer;font-size:12px;text-align:left;transition:all 0.15s }
.demo-btn:hover:not(:disabled) { transform:translateY(-1px) }
.demo-btn:disabled { opacity:0.4;cursor:not-allowed }
.demo-btn.video-wall:hover { border-color:#58a6ff;background:#1f6feb22 }
.demo-btn.ptz:hover { border-color:#f39c12;background:#f39c1222 }
.demo-btn.cloud:hover { border-color:#8e44ad;background:#8e44ad22 }
.demo-btn.reset { background:#2d1518;color:#f85149 }
.demo-btn.reset:hover { border-color:#f85149;background:#3d1a1d }

.log-box { flex:1;display:flex;flex-direction:column;min-height:0 }
.log-list { flex:1;overflow-y:auto;max-height:200px;font-family:'SF Mono',Consolas,monospace;font-size:10px }
.log-entry { padding:3px 0;border-bottom:1px solid #21262d;display:flex;gap:6px;align-items:flex-start }
.log-entry.success .log-icon { color:#3fb950 }
.log-entry.info .log-icon { color:#58a6ff }
.log-entry.warn .log-icon { color:#d29922 }
.log-entry.error .log-icon { color:#f85149 }
.log-time { color:#484f58;min-width:70px;flex-shrink:0 }
.log-icon { flex-shrink:0 }
.log-clear { border:none;background:none;font-size:10px;color:#484f58;cursor:pointer }
.log-clear:hover { color:#f85149 }
</style>
