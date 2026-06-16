<template>
  <div class="tools-check">
    <h1>工具检测</h1>
    <p class="subtitle">从 <code>config/tools.json</code> 检测项目工具</p>

    <div class="actions">
      <button class="btn-primary" @click="runCheck" :disabled="checking">
        {{ checking ? '检测中...' : '重新检测' }}
      </button>
      <span v-if="lastRefresh" class="last-refresh">上次检测：{{ lastRefresh }}</span>
    </div>

    <div v-if="error" class="error-box">{{ error }}</div>

    <!-- Summary -->
    <div v-if="report" class="summary-row">
      <div class="stat pass">通过：{{ report.summary.pass }}</div>
      <div class="stat fail">失败：{{ report.summary.fail }}</div>
      <div class="stat total">总计：{{ report.summary.total }}</div>
    </div>

    <!-- Tool List -->
    <div v-if="report && report.results" class="tool-list">
      <div
        v-for="tool in report.results"
        :key="tool.name"
        class="tool-item"
        :class="{ passed: tool.status === 'PASSED', failed: tool.status === 'FAILED' }"
      >
        <div class="tool-header">
          <span class="tool-status">{{ tool.status === 'PASSED' ? '✓' : '✗' }}</span>
          <span class="tool-name">{{ tool.name }}</span>
          <span v-if="tool.version" class="tool-version">{{ tool.version }}</span>
        </div>
        <div class="tool-detail">
          <div><strong>路径：</strong><code>{{ tool.configPath }}</code></div>
          <div><strong>存在：</strong>{{ tool.exists }} &nbsp;|&nbsp; <strong>可执行：</strong>{{ tool.executable }}</div>
          <div v-if="tool.error" class="tool-error">⚠ {{ tool.error }}</div>
        </div>
      </div>
    </div>

    <!-- Empty state -->
    <div v-else-if="!checking && !error" class="empty-state">
      <p>点击「重新检测」检测所有工具。</p>
    </div>
  </div>
</template>

<script>
export default {
  name: 'ToolsCheckView',
  data() {
    return {
      checking: false,
      error: null,
      report: null,
      lastRefresh: null
    }
  },
  mounted() {
    this.loadExistingReport()
  },
  methods: {
    async loadExistingReport() {
      try {
        const res = await fetch('/api/tools/config')
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
      } catch (e) {
        this.error = '后端无法访问，请确认服务已启动。'
      }
    },
    async runCheck() {
      this.checking = true
      this.error = null
      this.report = null
      try {
        const res = await fetch('/api/tools/check')
        const data = await res.json()
        if (!data.success) {
          this.error = data.error || '检测失败'
          return
        }
        this.report = data.report
        this.lastRefresh = data.refreshedAt
          ? new Date(data.refreshedAt).toLocaleString()
          : new Date().toLocaleString()
      } catch (e) {
        this.error = `运行检测失败：${e.message}`
      } finally {
        this.checking = false
      }
    }
  }
}
</script>

<style scoped>
.tools-check { max-width: 900px; }
h1 { font-size: 24px; margin-bottom: 4px; }
.subtitle { color: #6c7a89; margin-bottom: 20px; }
.subtitle code { background: #f0f2f5; padding: 1px 6px; border-radius: 3px; font-size: 13px; }

.actions { display: flex; align-items: center; gap: 16px; margin-bottom: 20px; }
.btn-primary {
  background: #3b7ddd; color: #fff; border: none; padding: 10px 24px;
  border-radius: 6px; font-size: 14px; cursor: pointer; font-weight: 600;
}
.btn-primary:hover:not(:disabled) { background: #2f6ab5; }
.btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }
.last-refresh { font-size: 13px; color: #6c7a89; }

.error-box {
  background: #ffeaea; color: #c0392b; padding: 12px 16px; border-radius: 6px;
  margin-bottom: 16px; font-size: 14px;
}

.summary-row { display: flex; gap: 16px; margin-bottom: 20px; }
.stat {
  padding: 8px 16px; border-radius: 6px; font-weight: 700; font-size: 14px;
}
.stat.pass { background: #d4edda; color: #155724; }
.stat.fail { background: #f8d7da; color: #721c24; }
.stat.total { background: #d6d8db; color: #383d41; }

.tool-list { display: flex; flex-direction: column; gap: 10px; }
.tool-item {
  background: #fff; border-radius: 8px; border: 1px solid #e8ecf2;
  padding: 14px 18px; transition: border-color 0.15s;
}
.tool-item.passed { border-left: 4px solid #27ae60; }
.tool-item.failed { border-left: 4px solid #e74c3c; }

.tool-header { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
.tool-status { font-size: 18px; }
.tool-item.passed .tool-status { color: #27ae60; }
.tool-item.failed .tool-status { color: #e74c3c; }
.tool-name { font-weight: 700; font-size: 15px; }
.tool-version { font-size: 13px; color: #6c7a89; margin-left: auto; }

.tool-detail { font-size: 13px; color: #4a5568; line-height: 1.6; }
.tool-detail code { background: #f7f8fa; padding: 1px 5px; border-radius: 3px; font-size: 12px; }
.tool-error { color: #c0392b; margin-top: 4px; }

.empty-state { text-align: center; padding: 40px; color: #6c7a89; }
</style>
