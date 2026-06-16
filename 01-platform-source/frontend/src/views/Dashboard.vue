<template>
  <div class="dashboard">
    <h1>招标演示平台</h1>
    <p class="subtitle">第 0.5 期 — 平台骨架</p>

    <div class="card-grid">
      <div class="card" @click="$router.push('/tools-check')">
        <div class="card-icon">🔧</div>
        <h3>工具检测</h3>
        <p>检测并验证所有必需工具：Blender、glTF-Transform、QCAD、WireGuard 等。</p>
        <span class="card-link">运行检测 →</span>
      </div>

      <div class="card" @click="$router.push('/3d-demo')">
        <div class="card-icon">🧊</div>
        <h3>3D 模块</h3>
        <p>基于 Blender + Verge3D 管线的 3D 可视化与交互场景。（占位）</p>
        <span class="card-link">进入 →</span>
      </div>

      <div class="card" @click="$router.push('/cad-demo')">
        <div class="card-icon">📐</div>
        <h3>CAD 模块</h3>
        <p>基于 QCAD / LibreCAD 的二维 CAD 绘图与设计。（占位）</p>
        <span class="card-link">进入 →</span>
      </div>

      <div class="card" @click="$router.push('/network-demo')">
        <div class="card-icon">🌐</div>
        <h3>组网模块</h3>
        <p>网络拓扑设计与 WireGuard VPN 配置管理。（占位）</p>
        <span class="card-link">进入 →</span>
      </div>
    </div>

    <div class="status-bar">
      <span>🟢 平台骨架就绪</span>
      <span>后端：<code>localhost:3070</code></span>
      <span>前端：<code>localhost:5173</code></span>
    </div>
  </div>
</template>

<script>
export default {
  name: 'DashboardView'
}
</script>

<style scoped>
.dashboard { max-width: 960px; }
h1 { font-size: 26px; margin-bottom: 6px; }
.subtitle { color: #6c7a89; margin-bottom: 28px; }

.card-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px; }
.card {
  background: #fff; border-radius: 8px; padding: 22px; cursor: pointer;
  border: 1px solid #e8ecf2; transition: box-shadow 0.15s, transform 0.15s;
}
.card:hover { box-shadow: 0 4px 16px rgba(0,0,0,0.08); transform: translateY(-2px); }
.card-icon { font-size: 32px; margin-bottom: 8px; }
.card h3 { font-size: 16px; margin-bottom: 6px; }
.card p { font-size: 13px; color: #6c7a89; line-height: 1.5; margin-bottom: 8px; }
.card-link { font-size: 13px; color: #3b7ddd; font-weight: 600; }

.status-bar {
  background: #fff; border-radius: 8px; padding: 14px 20px;
  display: flex; gap: 24px; font-size: 13px; color: #6c7a89;
  border: 1px solid #e8ecf2;
}
.status-bar code { background: #f0f2f5; padding: 2px 6px; border-radius: 3px; font-size: 12px; }
</style>
