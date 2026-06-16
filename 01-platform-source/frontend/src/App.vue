<template>
  <div id="app-container">
    <aside class="sidebar">
      <div class="sidebar-header">
        <h2>招标演示平台</h2>
        <span class="version">v0.5</span>
      </div>
      <nav>
        <router-link to="/" exact-active-class="active">
          <span class="nav-icon">📊</span> 首页
        </router-link>
        <router-link to="/tools-check" active-class="active">
          <span class="nav-icon">🔧</span> 工具检测
        </router-link>
        <router-link to="/3d-demo" active-class="active">
          <span class="nav-icon">🧊</span> 3D 模块
        </router-link>
        <router-link to="/cad-demo" active-class="active">
          <span class="nav-icon">📐</span> CAD 模块
        </router-link>
        <router-link to="/network-demo" active-class="active">
          <span class="nav-icon">🌐</span> 组网模块
        </router-link>
        <router-link to="/surveillance-demo" active-class="active">
          <span class="nav-icon">📹</span> 监控实训
        </router-link>
      </nav>
      <div class="sidebar-footer">
        <div class="status-dot" :class="backendStatus"></div>
        <span>{{ backendStatus === 'online' ? '后端在线' : '检测中...' }}</span>
      </div>
    </aside>
    <main class="main-content">
      <router-view />
    </main>
  </div>
</template>

<script>
export default {
  name: 'App',
  data() {
    return {
      backendStatus: 'checking'
    }
  },
  mounted() {
    this.checkBackend()
  },
  methods: {
    async checkBackend() {
      try {
        const res = await fetch('/api/health')
        if (res.ok) {
          const data = await res.json()
          if (data.status === 'ok') {
            this.backendStatus = 'online'
            return
          }
        }
      } catch (e) {
        // backend not ready yet
      }
      this.backendStatus = 'offline'
      setTimeout(() => this.checkBackend(), 5000)
    }
  }
}
</script>

<style>
* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f0f2f5; color: #1a1a2e; }
#app-container { display: flex; min-height: 100vh; }

/* ------- Sidebar ------- */
.sidebar {
  width: 220px; min-width: 220px;
  background: #1a1a2e;
  color: #e0e0e0;
  display: flex; flex-direction: column;
}
.sidebar-header {
  padding: 20px 16px 16px;
  border-bottom: 1px solid #16213e;
}
.sidebar-header h2 { font-size: 18px; font-weight: 700; color: #fff; }
.sidebar-header .version { font-size: 11px; color: #6c7a89; margin-left: 6px; }

nav { flex: 1; padding: 8px 0; }
nav a {
  display: flex; align-items: center; gap: 10px;
  padding: 10px 20px;
  color: #b0b0c8; text-decoration: none; font-size: 14px;
  border-left: 3px solid transparent;
  transition: all 0.15s;
}
nav a:hover { background: #16213e; color: #fff; }
nav a.active { background: #0f3460; color: #fff; border-left-color: #e94560; }
.nav-icon { font-size: 16px; width: 22px; text-align: center; }

.sidebar-footer {
  padding: 12px 20px; border-top: 1px solid #16213e;
  display: flex; align-items: center; gap: 8px; font-size: 12px;
}
.status-dot { width: 8px; height: 8px; border-radius: 50%; }
.status-dot.online { background: #27ae60; }
.status-dot.offline { background: #e74c3c; }
.status-dot.checking { background: #f39c12; animation: pulse 1s infinite; }
@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }

/* ------- Main ------- */
.main-content { flex: 1; padding: 24px 32px; overflow-y: auto; }
</style>
