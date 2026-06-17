<script setup lang="ts">
import { computed } from 'vue';
import { useThreeDemoStore } from '@/stores/threeDemo';

const three = useThreeDemoStore();

const latest = computed(() => three.uploadValidationResults[0] ?? null);

const steps = [
  '清空场景',
  '导入外部 GLB（须解析成功）',
  '导出 scene.json + GLB',
  '点击「上传验证」',
];
</script>

<template>
  <div class="training-panel">
    <div class="section-title">场景扩充验收流程</div>
    <ol class="steps">
      <li v-for="(s, i) in steps" :key="i">{{ s }}</li>
    </ol>

    <div v-if="three.hasCustomModel" class="status ok">
      已导入自定义模型
      <span v-if="three.wiringFlags.customModelImported"> · GLB 加载成功</span>
    </div>
    <div v-else class="status warn">尚未导入外部自定义模型</div>

    <template v-if="latest">
      <div class="section-title" style="margin-top: 12px">实训界面加载验证</div>
      <div class="summary" :class="latest.trainingLoadOk ? 'ok' : 'warn'">
        完整性 {{ latest.completenessPercent }}%
        · 加载 {{ latest.loadTimeMs }}ms
        · {{ latest.trainingLoadOk ? '实训界面运行正常' : '验证未通过' }}
      </div>
      <div v-for="c in latest.checks" :key="c.name" class="check-row">
        <el-tag :type="c.passed ? 'success' : 'danger'" size="small">
          {{ c.passed ? '通过' : '未通过' }}
        </el-tag>
        <span>{{ c.name }}</span>
      </div>
      <div v-if="latest.issues.length" class="issues">
        <div v-for="(issue, idx) in latest.issues" :key="idx">{{ issue }}</div>
      </div>
      <div v-if="latest.trainingUrl" class="training-link">
        <router-link :to="latest.trainingUrl" target="_blank">打开实训界面</router-link>
      </div>
    </template>
    <el-empty v-else description="完成导出后点击「上传验证」" :image-size="48" />
  </div>
</template>

<style scoped lang="scss">
.training-panel {
  padding: 12px;
  font-size: 12px;
}

.section-title {
  font-weight: 600;
  color: #e8f4ff;
  margin-bottom: 8px;
}

.steps {
  margin: 0 0 10px 18px;
  padding: 0;
  color: #8ba3c7;
  line-height: 1.6;
  font-size: 11px;
}

.status {
  padding: 8px 10px;
  border-radius: 6px;
  font-size: 11px;

  &.ok {
    background: rgba(102, 187, 106, 0.12);
    color: #66bb6a;
  }

  &.warn {
    background: rgba(255, 167, 38, 0.12);
    color: #ffb74d;
  }
}

.summary {
  padding: 8px 10px;
  border-radius: 6px;
  margin-bottom: 8px;
  font-size: 11px;

  &.ok {
    background: rgba(79, 195, 247, 0.1);
    color: #4fc3f7;
  }

  &.warn {
    background: rgba(239, 83, 80, 0.1);
    color: #ef5350;
  }
}

.check-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
  color: #8ba3c7;
  font-size: 11px;
}

.issues {
  margin-top: 8px;
  padding: 8px;
  border-radius: 6px;
  background: rgba(239, 83, 80, 0.08);
  color: #ef9a9a;
  font-size: 10px;
  line-height: 1.5;
}

.training-link {
  margin-top: 10px;

  a {
    color: #4fc3f7;
    font-size: 11px;
  }
}
</style>
