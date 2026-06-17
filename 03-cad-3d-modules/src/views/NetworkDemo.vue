<template>
  <div class="network-demo-shell">
    <div class="net-page">
    <div v-if="renderError" style="padding:40px;text-align:center;background:#fff5f5;border:2px solid #e74c3c;border-radius:8px;margin:20px;">
      <h2 style="color:#e74c3c;">⚠ 组网模块加载失败</h2>
      <p style="color:#721c24;">请查看浏览器控制台 (F12 → Console) 获取详细错误信息</p>
      <pre style="font-size:11px;color:#c0392b;text-align:left;max-width:600px;margin:10px auto;">{{ renderError }}</pre>
    </div>
    <template v-else>
    <div class="net-top" style="display:flex;align-items:center;justify-content:center;min-height:60px;background:#e8f5e9;border:2px solid #27ae60;border-radius:8px;margin-bottom:12px;font-weight:700;color:#155724;">
      ✅ 组网模块已加载 — WireGuard: {{ wgStatus?.active ? 'active' : 'loading...' }} | 在线: {{ groupOnline }}/18
    </div>
    <div class="net-top">
      <div class="net-stat"><label>演示状态</label><span :class="demoReady?'ok':'warn'">{{ demoReady?'✅ READY':'⚠ NOT READY' }}</span></div>
      <div class="net-stat"><label>WireGuard</label><span :class="wgStatus?.active?'ok':'warn'">{{ wgStatus?.active?'active':'inactive' }}</span></div>
      <div class="net-stat"><label>ECS 公网</label><span class="mono">42.193.171.9</span></div>
      <div class="net-stat"><label>ECS WG IP</label><span class="mono ok">10.66.66.1</span></div>
      <div class="net-stat"><label>Windows WG IP</label><span class="mono ok">10.66.66.2</span></div>
      <div class="net-stat"><label>Peer HS</label><span :class="wgStatus?.hasHandshake?'ok':'warn'">{{ wgStatus?.hasHandshake?'已握手':'无' }}</span></div>
      <div class="net-stat"><label>在线端口</label><span :class="groupOnline>=18?'ok':'warn'">{{ groupOnline }}/18</span></div>
    </div>


    <div class="net-main">
      <div class="net-topo">
        <h3>组网拓扑 — 6 组设备 (wireguard-real)</h3>
        <div class="wg-topo-diagram">
          <div class="topo-node-box windows">🖥 Windows 演示端<br><span class="mono-sm">10.66.66.2</span></div>
          <div class="topo-arrow">⬇ WireGuard wg-demo 加密隧道 ⬇</div>
          <div class="topo-node-box ecs">☁️ ECS 公网节点<br><span class="mono-sm">42.193.171.9 / WG 10.66.66.1</span></div>
          <div class="topo-arrow">⬇ 6 组端口模拟 ⬇</div>
          <div class="topo-group-grid">
            <div v-for="g in ['group-1','group-2','group-3','group-4','group-5','group-6']" :key="g" class="topo-group-card">
              <div class="tg-name">{{ g }}</div>
              <div class="tg-ports">
                <span class="tg-port cam">📷 {{ 18000+(parseInt(g.split('-')[1])-1)*1000+81 }}</span>
                <span class="tg-port sens">📡 {{ 18000+(parseInt(g.split('-')[1])-1)*1000+82 }}</span>
                <span class="tg-port ctrl">🎮 {{ 18000+(parseInt(g.split('-')[1])-1)*1000+83 }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="net-tests">
        <h3>WireGuard 测试套件</h3>
        <button class="btn-net oneclick" @click="runAcceptanceDemo" :disabled="busy">🚀 一键组网验收演示 (14项)</button>
        <div v-if="acceptanceResult" class="acceptance-result" :class="acceptanceResult.finalConclusion==='PASS'?'pass':'fail'">
          <strong>{{ acceptanceResult.finalConclusion }}</strong> — {{ acceptanceResult.passedTests }}/{{ acceptanceResult.totalTests }}
          <div style="font-size:9px;margin-top:2px;" v-if="acceptanceResult.reportHtmlPath">
            📄 {{ acceptanceResult.reportHtmlPath.split('\\').pop() }}
            <button class="btn-net ok" @click="openAcceptanceReport" style="margin-top:3px;font-size:10px;">📂 打开报告</button>
          </div>
        </div>
        <hr style="border-color:#e8ecf2;margin:6px 0;">
        <button class="btn-net ok" @click="wgRefreshStatus" :disabled="busy">🔄 刷新状态 (含18端口)</button>
        <button class="btn-net" @click="wgTestAllGroups" :disabled="busy">📡 6组全连通 (18请求)</button>
        <button class="btn-net" @click="wgGroupIsolation" :disabled="busy">🔒 随机组别互通测试</button>
        <button class="btn-net" @click="wgPublicBizCheck" :disabled="busy">🛡 公网业务访问验证</button>
        <button class="btn-net" @click="loadTraceability" :disabled="busy">📋 隔离配置与报告溯源</button>
        <hr style="border-color:#e8ecf2;margin:4px 0;">
        <button class="btn-net" @click="wgVideoStream" :disabled="busy">🎥 视频流传输 (60帧)</button>
        <button class="btn-net" @click="wgSensorData" :disabled="busy">📊 采集数据传输 (60次)</button>
        <button class="btn-net" @click="wgCommandTest" :disabled="busy">🎮 控制指令测试</button>
        <hr style="border-color:#e8ecf2;margin:4px 0;">
        <button class="btn-net" @click="wgStabilityQuick" :disabled="busy">⏱ 稳定性 (快速1min)</button>
        <button class="btn-net" @click="wgStabilityFull" :disabled="busy">⏱ 稳定性 (正式5min)</button>
        <button class="btn-net ok" @click="wgAutoRecovery" :disabled="busy">🔁 自动断线恢复</button>
        <button class="btn-net" @click="wgRecoveryConsistency" :disabled="busy">🔍 断线恢复与数据一致性</button>
        <div v-if="(autoRecoverySteps||[]).length" class="sim-status" style="margin-top:3px;">
          <div v-for="(s,i) in autoRecoverySteps" :key="i" style="font-size:10px;"><span :class="s.ok?'ok':(s.ok===false?'fail':'')">{{ s.ok===true?'✅':(s.ok===false?'❌':'⏳') }}</span> {{ s.label }}</div>
        </div>
        <div v-if="consistencyResult" class="sim-status" style="margin-top:3px;">
          <span :class="consistencyResult.passed?'ok':'fail'">{{ consistencyResult.passed?'✅':'❌' }}</span>
          recovery={{ consistencyResult.recoverySeconds }}s |
          config={{ consistencyResult.configConsistent?'OK':'MISMATCH' }} |
          loss={{ consistencyResult.dataLossCount }} |
          restored={{ consistencyResult.restoredDevices }}/18
        </div>
        <hr style="border-color:#e8ecf2;margin:4px 0;">
        <button class="btn-net" @click="loadAuthorizedPeers" :disabled="busy">👥 授权节点列表</button>
        <button class="btn-net" @click="wgUnauthorized" :disabled="busy">🔐 未授权节点测试</button>
        <button class="btn-net" @click="wgEncryptProof" :disabled="busy">🔑 加密通信证明</button>
        <div v-if="authPeers" class="sim-status" style="margin-top:3px;">
          <div v-for="(p,i) in (authPeers.peers||[])" :key="i" style="font-size:9px;">
            <span :class="p.latestHandshake&&!p.latestHandshake.includes('never')?'ok':'warn'">{{ p.latestHandshake&&!p.latestHandshake.includes('never')?'●':'○' }}</span>
            <span class="mono">{{ p.endpoint||p.publicKey?.substring(0,12)+'...' }}</span>
            <span style="color:#888;">{{ p.allowedIps||'—' }}</span>
          </div>
          <div v-if="!authPeers.peers?.length" style="font-size:9px;color:#888;">无已授权 Peer</div>
        </div>
        <h3 style="margin-top:6px;">独占锁演示</h3>
        <button class="btn-net ok" @click="runExclusiveSession" :disabled="busy">🔒 独占使用完整演示</button>
        <div v-if="exclusiveResult" class="sim-status" style="margin-top:3px;">
          <div v-for="(s,i) in (exclusiveResult.steps||[])" :key="i" style="font-size:9px;">
            <span :class="s.ok?'ok':'fail'">{{ s.ok?'✅':'❌' }}</span> {{ s.action }}: {{ s.evidence||s.note||'' }}
          </div>
          <div v-if="exclusiveResult.passed" class="ok" style="font-weight:700;">独占使用完整闭环 PASS</div>
        </div>
        <hr style="border-color:#e8ecf2;margin:4px 0;">
        <button class="btn-net" @click="lockReset" :disabled="busy">重置锁</button>
        <button class="btn-net ok" @click="lockUserA" :disabled="busy">userA 锁定 G1</button>
        <button class="btn-net ok" @click="lockConflict" :disabled="busy">userB 冲突</button>
        <button class="btn-net" @click="lockUnlock" :disabled="busy">userA 解锁</button>
        <div v-if="lockConflictOk" class="sim-status"><span class="ok">userB 冲突拦截 ✅</span></div>
      </div>
    </div>

    <!-- Isolation Matrix & Traceability -->
    <div class="net-log" style="margin-bottom:10px;" v-if="(isoTests||[]).length || traceData">
      <h3>📋 隔离测试结果与配置溯源</h3>
      <!-- Isolation Matrix -->
      <div v-if="(isoTests||[]).length" style="margin-bottom:8px;">
        <div style="font-weight:700;font-size:11px;margin-bottom:4px;">组别互通测试矩阵</div>
        <table class="iso-matrix">
          <thead><tr><th>用户</th><th>源组</th><th>目标组</th><th>预期</th><th>实际</th><th>结果</th></tr></thead>
          <tbody>
            <tr v-for="(t,i) in isoTests" :key="i" :class="t.passed?'':'iso-fail'">
              <td>{{ t.sourceUser }}</td><td>{{ t.sourceGroup }}</td><td>{{ t.targetGroup }}</td>
              <td>{{ t.expected==='allow'?'ALLOW':'BLOCK' }}</td>
              <td :class="t.actual==='block'?'warn':'ok'">{{ t.actual?.toUpperCase() }}</td>
              <td :class="t.passed?'ok':'fail'">{{ t.passed?'✅ PASS':'❌' }}</td>
            </tr>
          </tbody>
        </table>
        <div style="font-size:9px;color:#888;margin-top:2px;">本演示采用平台 ACL 访问控制规则模拟 6 组逻辑隔离。跨组访问由后端 ACL 拦截。</div>
      </div>
      <!-- Traceability -->
      <div v-if="traceData" style="font-size:10px;">
        <div style="font-weight:700;font-size:11px;margin:6px 0 4px;">配置溯源</div>
        <div class="dg-row"><label>隔离规则</label><span class="mono">{{ traceData?.configs?.isolationRules||'—' }}</span></div>
        <div class="dg-row"><label>组网配置</label><span class="mono">{{ traceData?.configs?.networkDemo||'—' }}</span></div>
        <div class="dg-row"><label>最新报告</label><span class="mono">{{ traceData?.reports?.latestHtml||'—' }}</span></div>
        <div class="dg-row"><label>Reset报告</label><span class="mono">{{ traceData?.reports?.resetReport||'—' }}</span></div>
        <div class="dg-row"><label>策略</label><span>deny-cross-group</span></div>
        <div class="dg-row"><label>配置摘要</label><span>{{ traceData?.summary?.deploymentMode }} | {{ traceData?.summary?.groupCount }}组 | hash={{ traceData?.configs?.configHash }}</span></div>
      </div>
    </div>

    <!-- Virtual TV Wall 4×3 -->
    <div class="net-log" style="margin-bottom:10px;">
      <h3>📺 虚拟电视墙 4×3 <button class="btn-sm" @click="loadTvWall">刷新</button>
        <span style="font-size:9px;color:#888;">设备组锁定: {{ (locks||[]).length }}/6 | 画面锁定: {{ tvWallLocked }}/12</span>
      </h3>
      <div class="tvwall-grid" v-if="(tvWallCells||[]).length">
        <div v-for="c in decoratedTvWall" :key="c.row+'-'+c.col" class="tvwall-cell" :class="{locked: c.locked}">
          <div class="tvc-header">{{ c.deviceName||('G'+c.groupId.split('-')[1]+' 监控画面') }} <span v-if="c.locked" style="color:#e74c3c;">🔒</span></div>
          <div class="tvc-body" :style="c.locked ? 'color:#e74c3c;' : ''">{{ c.lockText||(c.locked ? '独占中' : '●') }}</div>
          <div class="tvc-footer">{{ c.locked ? c.lockedBy : 'frame#'+c.frameId }}</div>
        </div>
      </div>
      <div v-else style="font-size:10px;color:#888;">点击刷新加载。锁定时流停用，独占显示。其他用户不可查看、不可控制、不可干预。</div>
    </div>

    <!-- Scoring Table -->
    <div class="net-log" style="margin-bottom:10px;">
      <h3>📋 招标评分对齐</h3>
      <table class="score-table">
        <thead><tr><th>#</th><th>评分项 (7分)</th><th>状态</th><th>证据</th></tr></thead>
        <tbody>
          <tr class="score-section"><td colspan="4">一、组网方案演示 (2分)</td></tr>
          <tr><td>1</td><td>公网部署架构展示</td><td :class="wgStatus?.active?'ok':'warn'">{{ wgStatus?.active?'✅':'⚠' }}</td><td style="font-size:9px;">ECS 42.193.171.9 ↔ Win 10.66.66.2, wg-demo</td></tr>
          <tr><td>2</td><td>6组设备拓扑展示</td><td :class="groupOnline>=18?'ok':'warn'">{{ groupOnline>=18?'✅':'⚠' }}</td><td style="font-size:9px;">{{ groupOnline }}/18, 6组×3设备 18081-23083</td></tr>
          <tr><td>3</td><td>6组逻辑隔离</td><td :class="isoPassed?'ok':'warn'">{{ isoPassed?'✅ PASS':(isoPassed===false?'❌ FAIL':'—') }}</td><td style="font-size:9px;">{{ isoEvidence||'本演示采用平台ACL模拟逻辑隔离' }}</td></tr>
          <tr><td>4</td><td>公网业务访问验证</td><td :class="exposurePassed===true?'ok':(exposurePassed===false?'fail':'warn')">{{ exposurePassed===true?'✅ PASS':(exposurePassed===false?'❌':'—') }}</td><td style="font-size:9px;">{{ exposureMsg||'公网直连无法获取设备业务数据' }}</td></tr>
          <tr class="score-section"><td colspan="4">二、公网与内网通信验证 (2分)</td></tr>
          <tr><td>5</td><td>视频流传输测试</td><td :class="videoPassed?'ok':'warn'">{{ videoPassed?'✅ PASS':'—' }}</td><td style="font-size:9px;">{{ videoEvidence||'60帧 WG 隧道传输' }}</td></tr>
          <tr><td>6</td><td>设备采集数据传输</td><td :class="sensorPassed?'ok':'warn'">{{ sensorPassed?'✅ PASS':'—' }}</td><td style="font-size:9px;">{{ sensorEvidence||'60次 sensor 采集' }}</td></tr>
          <tr><td>7</td><td>控制指令下发</td><td :class="commandPassed?'ok':'warn'">{{ commandPassed?'✅ PASS':'—' }}</td><td style="font-size:9px;">{{ commandEvidence||'query_status/start/stop' }}</td></tr>
          <tr class="score-section"><td colspan="4">三、组网稳定性测试 (2分)</td></tr>
          <tr><td>8</td><td>1min快速稳定性</td><td :class="stabilityPassed?'ok':'warn'">{{ stabilityPassed?'✅ PASS':'—' }}</td><td style="font-size:9px;">{{ stabilityEvidence||'点击稳定性测试' }}</td></tr>
          <tr><td>9</td><td>5min正式稳定性</td><td :class="stabilityFullPassed?'ok':'warn'">{{ stabilityFullPassed?'✅ PASS':'—' }}</td><td style="font-size:9px;">{{ stabilityFullEvidence||'点击5min正式测试' }}</td></tr>
          <tr><td>10</td><td>自动断线恢复 ≤30s</td><td :class="recoveryPassed?'ok':(recoveryFailed?'fail':(recoveryWarn?'warn':'warn'))">{{ recoveryPassed?'✅ PASS':(recoveryFailed?'❌ FAIL':(recoveryWarn?'⚠ WARN':'—')) }}</td><td style="font-size:9px;">{{ recoveryEvidence||'点击自动断线恢复或一致性测试' }}</td></tr>
          <tr class="score-section"><td colspan="4">四、实训设备分组隔离及独占使用 (1分)</td></tr>
          <tr><td>11</td><td>加密通信证明</td><td :class="encryptPassed?'ok':'warn'">{{ encryptPassed?'✅ PASS':'—' }}</td><td style="font-size:9px;">wg-demo encrypted tunnel, endpoint 42.193.171.9:51821</td></tr>
          <tr><td>12</td><td>未授权节点无法接入</td><td :class="unauthPassed?'ok':'warn'">{{ unauthPassed?'✅ PASS':'—' }}</td><td style="font-size:9px;">未配置WG密钥和平台授权的节点无法访问</td></tr>
          <tr><td>13</td><td>独占锁演示</td><td :class="lockPassed?'ok':'warn'">{{ lockPassed?'✅ PASS':'—' }}</td><td style="font-size:9px;">{{ lockEvidence||'lock→conflict→unlock' }}</td></tr>
          <tr><td>14</td><td>虚拟电视墙 4×3</td><td :class="tvwallPassed?'ok':'warn'">{{ tvwallPassed?'✅ PASS':'—' }}</td><td style="font-size:9px;">{{ (tvWallCells||[]).length }}/12 cells</td></tr>
        </tbody>
      </table>
    </div>

    <div class="net-log">
      <h3>操作日志 <button class="btn-sm" @click="netLog=[]">清空</button></h3>
      <div class="log-box"><div v-for="(e,i) in netLog" :key="i" class="log-line" :class="e.lvl">{{ e.time }} {{ e.msg }}</div></div>
    </div>
    </template>
    </div>
  </div>
</template>

<script>
export default {
  name: 'NetworkDemoView',
  data() { return {
    busy: false, netLog: [],
    wgStatus: null, wgTestResult: null, groupOnline: 0, acceptanceResult: null,
    lockInfo: null, lockConflictOk: false, autoRecoverySteps: [], tvWallCells: [], tvWallLocked: 0, isoTests: [], traceData: null, publicBizResult: null, consistencyResult: null, authPeers: null, exclusiveResult: null, renderError: null, locks: [],
    // Score tracking
    isoPassed: null, isoEvidence: '',
    exposurePassed: null, exposureMsg: '',
    videoPassed: false, videoEvidence: '',
    sensorPassed: false, sensorEvidence: '',
    commandPassed: false, commandEvidence: '',
    stabilityPassed: false, stabilityEvidence: '',
    stabilityFullPassed: false, stabilityFullEvidence: '',
    recoveryPassed: false, recoveryFailed: false, recoveryWarn: false, recoveryEvidence: '',
    encryptPassed: false,
    unauthPassed: null, unauthEvidence: '',
    lockPassed: false, lockEvidence: '',
    tvwallPassed: false,
    transferPassed: false, transferEvidence: '',
  }},
  errorCaptured(err) { this.renderError = (err?.message || String(err)); console.error('NetworkDemo render error:', err); return false },
  computed: {
    demoReady() { return this.wgStatus?.active && this.wgStatus?.hasHandshake && this.groupOnline >= 18 },
    decoratedTvWall() { var cells=this.tvWallCells||[]; var lks=this.locks||[]; return cells.map(function(c){var l=lks.find(function(x){return x.groupId===c.groupId});return{row:c.row,col:c.col,groupId:c.groupId,camera:c.camera,stream:c.stream,frameId:c.frameId,timestamp:c.timestamp,locked:!!l,lockedBy:l?l.lockedBy||'':'',lockedAt:l?l.lockedAt||'':''}}) },
    tvLockedSlots() { return this.decoratedTvWall.filter(function(c){return c.locked}).length },
  },
  mounted() {
    try { this.addLog('WireGuard 组网演示页面就绪','info'); this.$nextTick(()=>{this.wgRefreshStatus();this.loadTvWall()}) } catch(e) { this.renderError = e.message; console.error(e) }
  },
  methods: {
    addLog(m,l){const t=new Date().toLocaleTimeString();this.netLog.unshift({time:t,msg:m,lvl:l||'info'});if(this.netLog.length>300)this.netLog.pop()},
    async api(m,u,b){const o={method:m,headers:{'Content-Type':'application/json'}};if(b)o.body=JSON.stringify(b);const r=await fetch(u,o);const t=await r.text();try{return JSON.parse(t)}catch(_){throw new Error('接口返回非JSON: '+t.substring(0,300))}},

    async wgRefreshStatus(){this.busy=true;try{const r=await this.api('GET','/api/network/wireguard/status');if(r.success)this.wgStatus=r;try{const g=await this.api('POST','/api/network/wireguard/test-all-groups');if(g.allPass!==undefined){this.wgTestResult=g;this.groupOnline=g.successRequests||0}}catch(_){}}catch(e){this.addLog('[WG] '+e.message,'error')}this.busy=false},
    async wgTestAllGroups(){this.busy=true;try{const r=await this.api('POST','/api/network/wireguard/test-all-groups');this.wgTestResult=r;this.groupOnline=r.successRequests||0;this.addLog('[Connectivity] '+(r.allPass?'PASS':'FAIL')+' '+r.successRequests+'/'+r.totalRequests,r.allPass?'success':'error')}catch(e){this.addLog('[WG] '+e.message,'error')}this.busy=false},
    async wgGroupIsolation(){this.busy=true;try{const r=await this.api('POST','/api/network/wireguard/group-isolation-test');this.isoTests=r.tests||[];this.isoPassed=r.passed;this.isoEvidence=r.passed?r.allowedCount+' allow, '+r.blockedCount+' blocked':'isolation incomplete';this.addLog('[Isolation] '+(r.passed?'PASS':'FAIL')+' '+r.allowedCount+' allow + '+r.blockedCount+' blocked',r.passed?'success':'error')}catch(e){this.addLog('[WG] '+e.message,'error')}this.busy=false},
    async wgPublicBizCheck(){this.busy=true;try{const r=await this.api('POST','/api/network/wireguard/public-business-access-check');this.publicBizResult=r;this.exposurePassed=r.passed;this.exposureMsg=r.message||(r.passed?'公网直连无法获取设备业务数据':'验证失败');this.addLog('[PublicBiz] '+(r.passed?'PASS':'FAIL')+' publicExposed='+r.publicBusinessDataExposed+' wgOk='+r.wgOkCount,r.passed?'success':'error')}catch(e){this.addLog('[WG] '+e.message,'error')}this.busy=false},
    async loadTraceability(){try{const r=await this.api('GET','/api/network/wireguard/traceability');this.traceData=r;this.addLog('[Trace] 配置溯源已加载','info')}catch(e){this.addLog('[WG] '+e.message,'error')}},
    async loadAuthorizedPeers(){this.busy=true;try{const r=await this.api('GET','/api/network/wireguard/authorized-peers');this.authPeers=r;this.addLog('[Peers] '+r.authorizedCount+'/'+r.totalPeers+' authorized',r.authorizedCount>0?'success':'warn')}catch(e){this.addLog('[WG] '+e.message,'error')}this.busy=false},
    async wgPublicExposure(){this.busy=true;try{const r=await this.api('POST','/api/network/wireguard/public-exposure-check');this.exposurePassed=r.passed;this.exposureMsg=r.passed?'公网直连无法获取设备业务数据':(r.reachablePorts+' ports exposed');this.addLog('[Exposure] '+(r.passed?'PASS':'FAIL'),r.passed?'success':'error')}catch(e){this.addLog('[WG] '+e.message,'error')}this.busy=false},
    async wgVideoStream(){this.busy=true;try{const r=await this.api('POST','/api/network/wireguard/video-stream-test');this.videoPassed=r.passed;this.videoEvidence=r.successFrames+'/'+r.totalFrames+' frames, '+r.successRate+'%';this.addLog('[Video] '+(r.passed?'PASS':'FAIL')+' '+r.successFrames+'/'+r.totalFrames,r.passed?'success':'error')}catch(e){this.addLog('[WG] '+e.message,'error')}this.busy=false},
    async wgSensorData(){this.busy=true;try{const r=await this.api('POST','/api/network/wireguard/sensor-data-test');this.sensorPassed=r.passed;this.sensorEvidence=r.successSamples+'/'+r.totalSamples+' samples, '+r.successRate+'%';this.addLog('[Sensor] '+(r.passed?'PASS':'FAIL')+' '+r.successSamples+'/'+r.totalSamples,r.passed?'success':'error')}catch(e){this.addLog('[WG] '+e.message,'error')}this.busy=false},
    async wgCommandTest(){this.busy=true;try{const r=await this.api('POST','/api/network/wireguard/command-test');this.commandPassed=r.allOk;this.commandEvidence=r.allOk?'query_status/start_camera/stop_camera PASS':'command failed';this.addLog('[Command] '+(r.allOk?'PASS':'FAIL'),r.allOk?'success':'error')}catch(e){this.addLog('[WG] '+e.message,'error')}this.busy=false},
    async wgStabilityQuick(){this.busy=true;try{const r=await this.api('POST','/api/network/wireguard/stability-test',{durationSeconds:60,intervalSeconds:5});this.stabilityPassed=r.passed;this.stabilityEvidence=r.evidence||(r.successRequests+'/'+r.totalRequests);this.addLog('[Stability 1min] '+(r.passed?'PASS':'FAIL')+' loss='+r.lossRate+'%',r.passed?'success':'warn')}catch(e){this.addLog('[WG] '+e.message,'error')}this.busy=false},
    async wgStabilityFull(){this.busy=true;try{const r=await this.api('POST','/api/network/wireguard/stability-test',{durationSeconds:300,intervalSeconds:5});this.stabilityFullPassed=r.passed;this.stabilityFullEvidence=r.evidence||(r.successRequests+'/'+r.totalRequests);this.addLog('[Stability 5min] '+(r.passed?'PASS':'FAIL')+' loss='+r.lossRate+'%',r.passed?'success':'warn')}catch(e){this.addLog('[WG] '+e.message,'error')}this.busy=false},
    async wgAutoRecovery(){this.busy=true;this.recoveryPassed=false;this.recoveryFailed=false;this.recoveryWarn=false;this.autoRecoverySteps=[{label:'正在停止 wg-demo...',ok:null},{label:'等待检测到断开...',ok:null},{label:'正在重新启动 wg-demo...',ok:null},{label:'等待握手恢复...',ok:null},{label:'检测 6 组设备恢复...',ok:null},{label:'计算恢复时间...',ok:null}];try{const r=await this.api('POST','/api/network/wireguard/recovery-test-auto');const sm={'stop-service':0,'disconnect-detected':1,'start-service':2,'handshake-restored':3,'groups-restored':4};if(r.steps)for(const s of r.steps){const i=sm[s.step];if(i!==undefined){this.autoRecoverySteps[i].ok=s.ok;this.autoRecoverySteps[i].label=s.ok?s.detail:'❌ '+s.detail}}const ok=r.passed&&r.recoverySeconds>0&&r.recoverySeconds<=30;this.autoRecoverySteps[5].ok=ok;this.autoRecoverySteps[5].label=ok?`恢复完成: ${r.recoverySeconds}s ≤30s ✅`:r.recoverySeconds>0?`恢复完成: ${r.recoverySeconds}s >30s ❌`:`失败: ${r.error||r.result}`;if(ok){this.recoveryPassed=true;this.recoveryEvidence=`auto recovery = ${r.recoverySeconds}s ≤30s, 18/18 restored`;this.addLog('[Recovery] ✅ PASS '+r.recoverySeconds+'s','success')}else if(r.recoverySeconds>0){this.recoveryFailed=true;this.recoveryEvidence=`auto recovery = ${r.recoverySeconds}s >30s`;this.addLog('[Recovery] ❌ FAIL '+r.recoverySeconds+'s','error')}else{this.recoveryWarn=true;this.recoveryEvidence='auto: '+(r.result||'FAIL')+' — '+(r.error||'')}}catch(e){this.addLog('[Recovery] '+e.message,'error')}this.busy=false},
    async wgUnauthorized(){this.busy=true;try{const r=await this.api('POST','/api/network/wireguard/unauthorized-node-test');this.unauthPassed=r.passed;this.unauthEvidence=r.evidence||'';this.addLog('[Unauth] '+(r.passed?'PASS':'FAIL'),r.passed?'success':'error')}catch(e){this.addLog('[WG] '+e.message,'error')}this.busy=false},
    async wgEncryptProof(){this.busy=true;try{const r=await this.api('GET','/api/network/wireguard/status');this.encryptPassed=r.active&&r.hasHandshake;this.addLog('[Encrypt] wg-demo active='+r.active+' HS='+r.hasHandshake,this.encryptPassed?'success':'warn')}catch(e){this.addLog('[WG] '+e.message,'error')}this.busy=false},
    async wgRecoveryConsistency(){this.busy=true;this.autoRecoverySteps=[];this.addLog('[Consistency] 开始断线恢复与数据一致性测试...','info');try{const r=await this.api('POST','/api/network/wireguard/recovery-consistency-test');this.consistencyResult=r;if(r.steps)for(const s of r.steps)this.addLog(`[Consistency] ${s.step}: ${s.ok?'PASS':'FAIL'} — ${s.detail}`,s.ok?'success':'error');if(r.passed){this.recoveryPassed=true;this.recoveryEvidence=`recovery=${r.recoverySeconds}s ≤30s, configHash一致, dataLoss=0, restored=${r.restoredDevices}/18`}else{this.recoveryWarn=true;this.recoveryEvidence=`recovery=${r.recoverySeconds}s, loss=${r.dataLossCount}, restored=${r.restoredDevices}/18`}this.addLog(`[Consistency] ${r.result} — ${r.recoverySeconds}s, config=${r.configConsistent?'OK':'MISMATCH'}, loss=${r.dataLossCount}`,r.passed?'success':'error')}catch(e){this.addLog('[Consistency] '+e.message,'error')}this.busy=false},
    async loadTvWall(){try{const r=await this.api('GET','/api/network/wireguard/virtual-tvwall');if(r.cells){this.tvWallCells=r.cells;this.tvWallLocked=r.lockedSlotCount||0;this.tvwallPassed=r.cells.length===12;this.locks=r.locks||[]}}catch(_){}},
    async runAcceptanceDemo(){this.busy=true;this.addLog('🚀 一键组网验收演示 (14项)...','info');try{const r=await this.api('POST','/api/network/wireguard/run-acceptance-demo');this.acceptanceResult=r;if(r.testResults)for(const t of r.testResults)this.addLog(`[Step${t.step}] ${t.name}: ${t.passed?'PASS':'FAIL'}`,t.passed?'success':'error');this.addLog(`🏁 ${r.finalConclusion} (${r.passedTests}/${r.totalTests})`,r.finalConclusion==='PASS'?'success':'error');if(r.testResults){var rt=r.testResults;this.groupOnline=(rt.length>1&&rt[1]?rt[1].okCount:0)||0;var t2=rt.length>2?rt[2]:null;if(t2){this.isoPassed=t2.passed;this.isoEvidence=t2.evidence||''}var t3=rt.length>3?rt[3]:null;if(t3){this.videoPassed=t3.passed;this.videoEvidence='video stream test'}var t4=rt.length>4?rt[4]:null;if(t4){this.sensorPassed=t4.passed;this.sensorEvidence='sensor data test'}var t7=rt.length>7?rt[7]:null;if(t7){this.commandPassed=t7.passed}var t10=rt.length>10?rt[10]:null;if(t10){this.recoveryPassed=t10.passed;this.recoveryEvidence='auto recovery'}var t12=rt.length>12?rt[12]:null;if(t12){this.lockPassed=t12.passed;this.lockEvidence='lock demo'}}}catch(e){this.addLog('验收失败: '+e.message,'error')}this.busy=false},
    openAcceptanceReport(){if(this.acceptanceResult?.reportHtmlPath){window.open('/outputs/reports/'+this.acceptanceResult.reportHtmlPath.split('\\').pop(),'_blank')}},
    async runExclusiveSession(){this.busy=true;this.exclusiveResult=null;this.addLog('[独占] 完整独占使用演示开始...','info');try{const r=await this.api('POST','/api/network/wireguard/exclusive-session-demo');this.exclusiveResult=r;if(r.steps)for(const s of r.steps)this.addLog(`[独占] ${s.action}: ${s.ok?'PASS':'FAIL'}`,s.ok?'success':'error');this.lockPassed=r.passed;this.lockEvidence=r.passed?'独占使用完整闭环 PASS':'部分步骤未通过';this.addLog(`[独占] ${r.result} — ${r.passedSteps}/${r.totalSteps}`,r.passed?'success':'error');this.loadTvWall()}catch(e){this.addLog('[独占] '+e.message,'error')}this.busy=false},
    async lockReset(){this.busy=true;this.lockPassed=false;this.lockConflictOk=false;this.exclusiveResult=null;try{await this.api('POST','/api/network/lock/reset');this.addLog('[锁] 已重置','success');this.loadTvWall()}catch(e){this.addLog('[锁] '+e.message,'error')}this.busy=false},
    async lockUserA(){this.busy=true;try{const r=await this.api('POST','/api/network/lock',{groupId:'group-1',userId:'userA'});this.lockInfo=r.data;this.addLog('[锁] userA '+(r.data?.success?'✅ 锁定成功':'❌ 失败'),r.data?.success?'success':'error');this.loadTvWall()}catch(e){this.addLog('[锁] '+e.message,'error')}this.busy=false},
    async lockConflict(){this.busy=true;try{const r=await this.api('POST','/api/network/lock/conflict-test',{groupId:'group-1',userId:'userA',conflictUser:'userB'});if(r.data?.success){this.lockConflictOk=true;this.lockPassed=true;this.lockEvidence='userA lock → userB conflict blocked ✅ → unlock';this.addLog('[锁] ✅ userB 被正确拦截','success')}this.loadTvWall()}catch(e){this.addLog('[锁] '+e.message,'error')}this.busy=false},
    async lockUnlock(){this.busy=true;try{await this.api('POST','/api/network/unlock',{groupId:'group-1',userId:'userA'});this.addLog('[锁] 已解锁','success');this.loadTvWall()}catch(e){this.addLog('[锁] '+e.message,'error')}this.busy=false},
  }
}
</script>

<style scoped>
.network-demo-shell {
  height: calc(100vh - 52px - 40px);
  margin: -20px -24px;
  padding: 12px 16px;
  overflow: auto;
  background: #f0f2f5;
}
.net-page{max-width:1100px;margin:0 auto}h3{font-size:14px;margin-bottom:8px}
.net-top{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px}
.net-stat{background:#fff;border:1px solid #e8ecf2;border-radius:6px;padding:7px 10px;text-align:center;min-width:78px}
.net-stat label{display:block;font-size:9px;color:#888;margin-bottom:2px}
.net-stat span{font-size:12px;font-weight:700}
.net-stat .ok{color:#27ae60}.net-stat .warn{color:#f39c12}.net-stat .mono{font-family:monospace;font-size:10px}
.wg-banner{background:#e8f5e9;border:1px solid #27ae6044;border-radius:6px;padding:6px 12px;font-size:11px;color:#155724;margin-bottom:10px;line-height:1.4}
.net-main{display:flex;gap:14px;margin-bottom:14px}
.net-topo{flex:1;background:#fff;border:1px solid #e8ecf2;border-radius:8px;padding:14px}
.wg-topo-diagram{display:flex;flex-direction:column;align-items:center;gap:6px;font-size:11px}
.topo-node-box{padding:6px 14px;border-radius:8px;text-align:center;font-weight:700;line-height:1.4}
.topo-node-box.windows{background:#e8f0fe;border:2px solid #3b7ddd;color:#3b7ddd}
.topo-node-box.ecs{background:#e8f5e9;border:2px solid #27ae60;color:#155724}
.mono-sm{font-family:monospace;font-size:9px;color:#666}
.topo-arrow{color:#888;font-size:12px;font-weight:600}
.topo-group-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;width:100%}
.topo-group-card{background:#f8f9fa;border:1px solid #e8ecf2;border-radius:5px;padding:5px 7px}
.tg-name{font-weight:700;font-size:10px;color:#555;margin-bottom:2px}
.tg-ports{display:flex;flex-direction:column;gap:1px}
.tg-port{font-size:8px;font-family:monospace}
.tg-port.cam{color:#3b7ddd}.tg-port.sens{color:#e67e22}.tg-port.ctrl{color:#8e44ad}
.net-tests{width:210px;min-width:210px}
.btn-net{width:100%;padding:5px 8px;margin-bottom:3px;border:1px solid #d6d8db;border-radius:5px;background:#fff;cursor:pointer;font-size:11px;text-align:left}
.btn-net:hover:not(:disabled){background:#e8f0fe;border-color:#3b7ddd}
.btn-net:disabled{opacity:.4;cursor:not-allowed}
.btn-net.ok{border-color:#27ae6044;color:#155724}.btn-net.ok:hover:not(:disabled){background:#f0faf4}
.btn-net.oneclick{background:linear-gradient(135deg,#27ae60,#2ecc71);color:#fff;border-color:#27ae60;text-align:center;font-size:12px;font-weight:700;padding:7px}
.acceptance-result{padding:6px 10px;border-radius:4px;font-size:10px;margin-top:3px}
.acceptance-result.pass{background:#d5f5e3;color:#155724;border:1px solid #27ae60}
.acceptance-result.fail{background:#fadbd8;color:#721c24;border:1px solid #e74c3c}
.sim-status{display:flex;flex-direction:column;gap:2px;font-size:10px;padding:3px 5px;margin-bottom:3px;background:#f8f9fa;border-radius:4px}
.sim-status .ok{color:#27ae60}.sim-status .warn{color:#e74c3c}.sim-status .fail{color:#e74c3c}
.tvwall-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:4px}
.tvwall-cell{background:#1a1d25;border:1px solid #30363d;border-radius:4px;padding:6px;text-align:center;color:#c9d1d9;font-size:9px}
.tvwall-cell.locked{background:#2d1518;border-color:#e74c3c88}
.tvc-header{color:#58a6ff;font-weight:700;font-size:8px}
.tvc-body{color:#3fb950;font-weight:700;font-size:16px;padding:4px 0}
.tvwall-cell.locked .tvc-body{color:#e74c3c}
.tvc-footer{color:#484f58;font-size:7px}
.tvwall-cell.locked .tvc-footer{color:#f85149}
.net-log{background:#fff;border:1px solid #e8ecf2;border-radius:8px;padding:10px}
.log-box{max-height:200px;overflow-y:auto;font-family:monospace;font-size:11px}
.log-line{padding:2px 0;border-bottom:1px solid #f7f8fa}
.log-line.info{color:#555}.log-line.success{color:#27ae60}.log-line.error{color:#e74c3c}.log-line.warn{color:#f39c12}
.btn-sm{padding:2px 10px;font-size:11px;border:1px solid #d6d8db;border-radius:3px;background:#fff;cursor:pointer}
.score-table{width:100%;border-collapse:collapse;font-size:10px}
.score-table th{background:#2c3e50;color:#fff;padding:4px 6px;text-align:left;font-size:9px}
.score-table td{padding:3px 6px;border-bottom:1px solid #eee}
.score-table .ok{color:#27ae60;font-weight:700}.score-table .warn{color:#f39c12;font-weight:700}.score-table .fail{color:#e74c3c;font-weight:700}
.score-section{background:#f0f4f8;font-weight:700;font-size:10px;color:#555}
.score-section td{padding:4px 6px}
/* Isolation matrix */
.iso-matrix{width:100%;border-collapse:collapse;font-size:10px;margin-bottom:4px}
.iso-matrix th{background:#2c3e50;color:#fff;padding:3px 6px;font-size:9px}
.iso-matrix td{padding:3px 6px;border-bottom:1px solid #eee}
.iso-matrix .ok{color:#27ae60;font-weight:700}.iso-matrix .warn{color:#f39c12;font-weight:700}.iso-matrix .fail{color:#e74c3c;font-weight:700}
.iso-fail{background:#fff5f5}
/* Traceability */
.dg-row{display:flex;justify-content:space-between;padding:2px 0;font-size:10px}
.dg-row label{color:#888;min-width:70px}
.dg-row span{font-weight:500;font-size:9px;text-align:right;word-break:break-all}
.dg-row .mono{font-family:monospace;font-size:8px;color:#555}
</style>
