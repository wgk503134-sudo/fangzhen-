<template>
  <div id="app-container">
    <header class="topbar">
      <h1>组网演示平台</h1>
      <span class="version">Phase 3.5 · WireGuard</span>
      <span class="status" :class="backendStatus">{{ backendStatus === 'online' ? '后端在线' : '后端离线' }}</span>
    </header>
    <main><router-view /></main>
  </div>
</template>

<script>
export default {
  name: 'App',
  data() { return { backendStatus: 'checking' } },
  mounted() { this.checkBackend() },
  methods: {
    async checkBackend() {
      try {
        const res = await fetch('/api/health')
        if (res.ok && (await res.json()).status === 'ok') { this.backendStatus = 'online'; return }
      } catch (_) {}
      this.backendStatus = 'offline'
      setTimeout(() => this.checkBackend(), 5000)
    }
  }
}
</script>

<style>
* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f0f2f5; }
#app-container { min-height: 100vh; }
.topbar { display: flex; align-items: center; gap: 16px; padding: 12px 20px; background: #1a1a2e; color: #e0e0e0; }
.topbar h1 { font-size: 18px; font-weight: 600; }
.version { font-size: 12px; opacity: 0.7; }
.status { margin-left: auto; font-size: 12px; }
.status.online { color: #27ae60; }
.status.offline { color: #e74c3c; }
main { padding: 12px; }
</style>
