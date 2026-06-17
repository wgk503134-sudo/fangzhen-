<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Odometer,
  Box,
  EditPen,
  Connection,
  Monitor,
  Document,
} from '@element-plus/icons-vue';
import { NAV_ITEMS } from '@/data/scoreItems';
import { DEMO_FLOW_ROUTES } from '@/data/demoPresentation';
import { useDemoStore } from '@/stores/demo';
import DemoModuleBanner from '@/components/DemoModuleBanner.vue';

const route = useRoute();
const router = useRouter();
const demo = useDemoStore();

const iconMap: Record<string, typeof Odometer> = {
  Odometer,
  Box,
  EditPen,
  Connection,
  Monitor,
  Document,
};

const navItems = computed(() => {
  if (!demo.presentationMode) return NAV_ITEMS;
  const order = [...DEMO_FLOW_ROUTES];
  return [...NAV_ITEMS].sort((a, b) => order.indexOf(a.path as typeof order[number]) - order.indexOf(b.path as typeof order[number]));
});

const pageTitle = computed(() => (route.meta.title as string) ?? '演示平台');

function go(path: string) {
  router.push(path);
}
</script>

<template>
  <el-container class="layout-root">
    <!-- 左侧导航 -->
    <el-aside width="240px" class="layout-aside">
      <div class="brand">
        <div class="brand-icon" />
        <div>
          <div class="brand-name">安防仿真演示</div>
          <div class="brand-ver">v{{ demo.meta.version }}</div>
        </div>
      </div>

      <el-menu
        :default-active="route.path"
        background-color="transparent"
        text-color="#8ba3c7"
        active-text-color="#4fc3f7"
        class="side-menu"
      >
        <el-menu-item
          v-for="nav in navItems"
          :key="nav.path"
          :index="nav.path"
          @click="go(nav.path)"
        >
          <el-icon><component :is="iconMap[nav.icon]" /></el-icon>
          <span>{{ nav.name }}</span>
          <el-tag v-if="nav.scored" size="small" class="nav-score-tag" type="info">
            计分
          </el-tag>
        </el-menu-item>
      </el-menu>

      <div class="aside-footer">
        <div v-if="demo.presentationMode" class="demo-mode-badge">演示模式</div>
        <div class="score-mini">
          <span>当前得分</span>
          <strong>{{ demo.totalEarnedPoints }} / {{ demo.totalScore }}</strong>
        </div>
        <el-progress
          :percentage="demo.completionRate"
          :stroke-width="6"
          color="#4fc3f7"
        />
      </div>
    </el-aside>

    <el-container class="layout-main">
      <!-- 顶部状态栏 -->
      <el-header class="layout-header" height="52px">
        <div class="header-left">
          <h1 class="page-title">{{ pageTitle }}</h1>
          <el-tag v-if="demo.presentationMode" effect="dark" type="warning" size="small">演示模式</el-tag>
          <el-tag v-else effect="dark" type="success" size="small">离线演示</el-tag>
        </div>
        <div class="header-right">
          <span class="meta-item">{{ demo.meta.projectCode }}</span>
          <span class="meta-divider">|</span>
          <span class="meta-item">{{ demo.meta.bidDate }}</span>
          <span class="meta-divider">|</span>
          <el-tag
            :type="demo.demoStatus === 'ready' ? 'success' : 'info'"
            size="small"
            effect="plain"
          >
            {{ demo.statusLabels[demo.demoStatus] }}
          </el-tag>
        </div>
      </el-header>

      <!-- 主内容区 -->
      <el-main class="layout-content">
        <DemoModuleBanner v-if="route.path !== '/dashboard'" />
        <router-view />
      </el-main>
    </el-container>
  </el-container>
</template>

<style scoped lang="scss">
.layout-root {
  height: 100vh;
  background: var(--bg-base);
}

.layout-aside {
  display: flex;
  flex-direction: column;
  background: linear-gradient(180deg, #0c1829 0%, #0a1420 100%);
  border-right: 1px solid var(--border-color);
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 20px 16px;
  border-bottom: 1px solid var(--border-color);
}

.brand-icon {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  background: linear-gradient(135deg, #1565c0, #4fc3f7);
  box-shadow: 0 0 12px rgba(79, 195, 247, 0.4);
}

.brand-name {
  font-size: 14px;
  font-weight: 700;
  color: #e8f4ff;
}

.brand-ver {
  font-size: 11px;
  color: var(--text-muted);
  margin-top: 2px;
}

.side-menu {
  flex: 1;
  border: none;
  padding: 8px;
}

:deep(.el-menu-item) {
  border-radius: 6px;
  margin-bottom: 4px;
  height: 44px;

  &.is-active {
    background: rgba(79, 195, 247, 0.12) !important;
    border: 1px solid rgba(79, 195, 247, 0.3);
  }
}

.nav-score-tag {
  margin-left: auto;
  transform: scale(0.85);
}

.aside-footer {
  padding: 16px;
  border-top: 1px solid var(--border-color);
}

.score-mini {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--text-muted);
  margin-bottom: 8px;

  strong {
    color: #4fc3f7;
    font-size: 14px;
  }
}

.layout-main {
  flex-direction: column;
  overflow: hidden;
}

.layout-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px;
  background: rgba(12, 24, 41, 0.95);
  border-bottom: 1px solid var(--border-color);
  backdrop-filter: blur(8px);
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.page-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #e8f4ff;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--text-muted);
}

.meta-divider {
  opacity: 0.3;
}

.demo-mode-badge {
  font-size: 11px;
  color: #ffa726;
  text-align: center;
  margin-bottom: 8px;
  padding: 4px;
  border-radius: 4px;
  background: rgba(255, 167, 38, 0.12);
  border: 1px solid rgba(255, 167, 38, 0.3);
}

.layout-content {
  padding: 20px 24px;
  overflow: auto;
  background: var(--bg-base);
}
</style>
