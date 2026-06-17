<script setup lang="ts">
import {
  STANDARD_DEMO_8MIN,
  FULL_DEMO_12MIN,
  JUDGE_QA,
  PRE_DEMO_CHECKLIST,
  MODULE_DEMO_GUIDES,
} from '@/data/demoScript';
import { SCORE_MODULES } from '@/data/scoreItems';
</script>

<template>
  <div class="demo-script-panel panel">
    <div class="section-title">现场演示脚本</div>

    <el-tabs type="border-card" class="script-tabs">
      <el-tab-pane label="8 分钟标准流程">
        <el-table :data="STANDARD_DEMO_8MIN" size="small" stripe>
          <el-table-column prop="time" label="时间" width="70" />
          <el-table-column prop="action" label="环节" width="120" />
          <el-table-column prop="detail" label="讲解要点" min-width="280" />
        </el-table>
      </el-tab-pane>

      <el-tab-pane label="12 分钟完整流程">
        <el-table :data="FULL_DEMO_12MIN" size="small" stripe>
          <el-table-column prop="time" label="时间" width="70" />
          <el-table-column prop="action" label="环节" width="140" />
          <el-table-column prop="detail" label="讲解要点" min-width="280" />
        </el-table>
      </el-tab-pane>

      <el-tab-pane label="模块讲解口径">
        <div v-for="mod in SCORE_MODULES" :key="mod.id" class="talk-block">
          <div class="talk-head">{{ mod.name }}（{{ mod.totalPoints }} 分）</div>
          <p class="talk-text">{{ MODULE_DEMO_GUIDES[mod.id]?.talkingPoints }}</p>
        </div>
        <div class="talk-block">
          <div class="talk-head">报告中心</div>
          <p class="talk-text">{{ MODULE_DEMO_GUIDES.report.talkingPoints }}</p>
        </div>
      </el-tab-pane>

      <el-tab-pane label="评委追问口径">
        <div v-for="(qa, i) in JUDGE_QA" :key="i" class="qa-block">
          <div class="qa-q">Q：{{ qa.q }}</div>
          <div class="qa-a">A：{{ qa.a }}</div>
        </div>
      </el-tab-pane>

      <el-tab-pane label="演示前检查清单">
        <ul class="checklist">
          <li v-for="(item, i) in PRE_DEMO_CHECKLIST" :key="i">{{ item }}</li>
        </ul>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<style scoped lang="scss">
.demo-script-panel {
  margin-top: 16px;
}

.section-title {
  font-size: 15px;
  font-weight: 600;
  color: #e8f4ff;
  margin-bottom: 12px;
}

.script-tabs {
  background: transparent;
  border-color: var(--border-color);

  :deep(.el-tabs__header) {
    background: rgba(12, 24, 41, 0.6);
  }
}

.talk-block {
  margin-bottom: 14px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border-color);
}

.talk-head {
  font-size: 13px;
  font-weight: 600;
  color: #4fc3f7;
  margin-bottom: 6px;
}

.talk-text {
  margin: 0;
  font-size: 12px;
  color: #8ba3c7;
  line-height: 1.6;
}

.qa-block {
  margin-bottom: 12px;
  padding: 10px;
  border-radius: 6px;
  background: rgba(79, 195, 247, 0.06);
  border: 1px solid var(--border-color);
}

.qa-q {
  font-size: 12px;
  font-weight: 600;
  color: #ffa726;
  margin-bottom: 6px;
}

.qa-a {
  font-size: 12px;
  color: #8ba3c7;
  line-height: 1.6;
}

.checklist {
  margin: 0;
  padding-left: 20px;
  font-size: 12px;
  color: #8ba3c7;
  line-height: 2;
}
</style>
