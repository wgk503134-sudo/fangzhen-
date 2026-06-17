<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowRight, Odometer } from '@element-plus/icons-vue';
import { useDemoStore } from '@/stores/demo';
import { SCORE_MODULES } from '@/data/scoreItems';
import { MODULE_DEMO_GUIDES } from '@/data/demoScript';
import { getNextRoute } from '@/data/demoPresentation';

const props = defineProps<{
  moduleId?: string;
}>();

const route = useRoute();
const router = useRouter();
const demo = useDemoStore();

const effectiveModuleId = computed(() => {
  if (props.moduleId) return props.moduleId;
  if (route.path === '/report') return 'report';
  return SCORE_MODULES.find((m) => m.route === route.path)?.id ?? null;
});

const moduleConfig = computed(() =>
  SCORE_MODULES.find((m) => m.id === effectiveModuleId.value),
);

const guide = computed(() =>
  effectiveModuleId.value ? MODULE_DEMO_GUIDES[effectiveModuleId.value] : null,
);

const completedItems = computed(() => {
  if (!moduleConfig.value) return [];
  return moduleConfig.value.items.filter((i) => demo.completedIds.includes(i.id));
});

const pendingItems = computed(() => {
  if (!moduleConfig.value) return [];
  return moduleConfig.value.items.filter((i) => !demo.completedIds.includes(i.id));
});

const earned = computed(() =>
  completedItems.value.reduce((s, i) => s + i.points, 0),
);

const nextRoute = computed(() => getNextRoute(route.path));

const showBanner = computed(() => demo.presentationMode);

function go(path: string) {
  router.push(path);
}
</script>

<template>
  <div v-if="showBanner" class="demo-module-banner" :class="{ active: demo.presentationMode }">
    <div class="banner-top">
      <div class="banner-title">
        <el-tag v-if="demo.presentationMode" type="warning" size="small" effect="dark">演示模式</el-tag>
        <span v-if="moduleConfig">{{ moduleConfig.name }}</span>
        <span v-else-if="effectiveModuleId === 'report'">报告中心</span>
        <span v-if="moduleConfig" class="pts">分值 {{ moduleConfig.totalPoints }} 分 · 已完成 {{ earned }}/{{ moduleConfig.totalPoints }}</span>
      </div>
      <div class="banner-nav">
        <el-button size="small" :icon="Odometer" @click="go('/dashboard')">返回总览</el-button>
        <el-button v-if="nextRoute" size="small" type="primary" :icon="ArrowRight" @click="go(nextRoute!)">
          进入下一模块
        </el-button>
      </div>
    </div>

    <div v-if="guide" class="banner-body">
      <div class="col">
        <div class="col-label">建议演示步骤</div>
        <ol class="steps">
          <li v-for="(step, i) in guide.steps" :key="i">{{ step }}</li>
        </ol>
      </div>
      <div class="col">
        <div class="col-label">已完成评分项（{{ completedItems.length }}）</div>
        <div v-if="completedItems.length" class="tags">
          <el-tag v-for="item in completedItems" :key="item.id" type="success" size="small">{{ item.title }}</el-tag>
        </div>
        <div v-else class="muted">尚未完成评分项</div>
        <div v-if="pendingItems.length && moduleConfig" class="col-label next">下一步提示</div>
        <div v-if="pendingItems.length" class="next-hint">
          待完成：{{ pendingItems[0].title }}（{{ pendingItems[0].points }} 分）
        </div>
        <div v-else class="next-hint ok">{{ guide.nextHint }}</div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.demo-module-banner {
  background: var(--bg-panel);
  border: 1px solid var(--border-color);
  border-radius: 10px;
  padding: 14px 16px;
  margin-bottom: 16px;

  &.active {
    border-color: rgba(255, 167, 38, 0.45);
    background: linear-gradient(145deg, rgba(255, 167, 38, 0.08), var(--bg-panel));
  }
}

.banner-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 12px;
}

.banner-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 14px;
  font-weight: 600;
  color: #e8f4ff;

  .pts {
    font-size: 12px;
    font-weight: 400;
    color: var(--text-muted);
  }
}

.banner-nav {
  display: flex;
  gap: 8px;
}

.banner-body {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  border-top: 1px solid var(--border-color);
  padding-top: 12px;

  @media (max-width: 900px) {
    grid-template-columns: 1fr;
  }
}

.col-label {
  font-size: 12px;
  font-weight: 600;
  color: #4fc3f7;
  margin-bottom: 8px;

  &.next {
    margin-top: 12px;
    color: #ffa726;
  }
}

.steps {
  margin: 0;
  padding-left: 18px;
  font-size: 12px;
  color: #8ba3c7;
  line-height: 1.7;
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.muted {
  font-size: 12px;
  color: var(--text-muted);
}

.next-hint {
  font-size: 12px;
  color: #ffa726;

  &.ok {
    color: #66bb6a;
  }
}
</style>
