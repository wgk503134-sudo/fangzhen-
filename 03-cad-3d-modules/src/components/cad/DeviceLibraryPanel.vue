<script setup lang="ts">
import { ref, computed } from 'vue';
import { Search } from '@element-plus/icons-vue';
import {
  CAD_DEVICE_CATALOG,
  CONNECTION_TYPE_LABEL,
  type CadDeviceTemplate,
} from '@/data/cadDevices';
import { TOOL_MODEL_CATALOG } from '@/data/toolModels';
import { useSceneToolRegistry } from '@/stores/sceneToolRegistry';

const emit = defineEmits<{
  add: [templateId: string];
  dragStart: [templateId: string];
}>();

const sceneTools = useSceneToolRegistry();
const keyword = ref('');
const typeFilter = ref('');

const categories = computed(() =>
  [...new Set(CAD_DEVICE_CATALOG.map((d) => d.category))],
);

const deviceTypes = computed(() =>
  [...new Set(CAD_DEVICE_CATALOG.map((d) => d.type))],
);

const sceneToolTemplates = computed(() => {
  const registered = new Set(sceneTools.registeredDeviceTypes);
  return TOOL_MODEL_CATALOG.filter((t) => registered.has(t.deviceType)).map(
    (t) => t.cadTemplate,
  );
});

const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  return CAD_DEVICE_CATALOG.filter((d) => {
    const matchKw =
      !kw ||
      d.name.toLowerCase().includes(kw) ||
      d.category.toLowerCase().includes(kw) ||
      d.type.toLowerCase().includes(kw);
    const matchType = !typeFilter.value || d.type === typeFilter.value;
    return matchKw && matchType;
  });
});

const filteredSceneTools = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  return sceneToolTemplates.value.filter((d) => {
    if (!kw) return true;
    return (
      d.name.toLowerCase().includes(kw) ||
      d.type.toLowerCase().includes(kw) ||
      d.category.toLowerCase().includes(kw)
    );
  });
});

function onDragStart(e: DragEvent, dev: CadDeviceTemplate) {
  e.dataTransfer?.setData('deviceId', dev.id);
  emit('dragStart', dev.id);
}

function onClickAdd(dev: CadDeviceTemplate) {
  emit('add', dev.id);
}
</script>

<template>
  <div class="device-lib">
    <div class="lib-title">设备库</div>
    <el-input
      v-model="keyword"
      :prefix-icon="Search"
      placeholder="搜索名称 / 类型 / 分类"
      size="small"
      clearable
    />
    <el-select
      v-model="typeFilter"
      placeholder="类型筛选"
      size="small"
      clearable
      style="width: 100%; margin-top: 8px"
    >
      <el-option v-for="t in deviceTypes" :key="t" :label="t" :value="t" />
    </el-select>
    <div class="lib-count">共 {{ filtered.length }} 项 · {{ categories.length }} 类</div>

    <div v-if="filteredSceneTools.length" class="tool-section">
      <div class="tool-section-title">场景已识别工具（可放置图例）</div>
      <div
        v-for="dev in filteredSceneTools"
        :key="dev.id"
        class="device-card tool-card"
        draggable="true"
        @dragstart="onDragStart($event, dev)"
        @click="onClickAdd(dev)"
      >
        <div class="photo" :style="{ background: dev.photoColor }">
          <span class="photo-label">工具</span>
        </div>
        <div class="info">
          <div class="name">{{ dev.name }}</div>
          <el-tag size="small" type="success" effect="plain">{{ dev.type }}</el-tag>
          <div class="cat">{{ dev.category }}</div>
          <div class="legend-hint">图例：{{ dev.legendLabel }}</div>
        </div>
      </div>
    </div>

    <div class="device-list">
      <div
        v-for="dev in filtered"
        :key="dev.id"
        class="device-card"
        draggable="true"
        @dragstart="onDragStart($event, dev)"
        @click="onClickAdd(dev)"
      >
        <div class="photo" :class="{ 'symbol-preview': dev.imageUrl.includes('cad_local_symbol_library') }">
          <img v-if="dev.imageUrl" :src="dev.imageUrl" :alt="dev.name" class="photo-img" />
          <div v-else class="photo-fallback" :style="{ background: dev.photoColor }">
            <span class="photo-label">实物</span>
          </div>
        </div>
        <div class="info">
          <div class="name">{{ dev.name }}</div>
          <el-tag size="small" effect="plain">{{ dev.type }}</el-tag>
          <div class="cat">{{ dev.category }}</div>
          <div class="legend-hint">图例：{{ dev.legendLabel }}</div>
          <div class="conn-hint">
            连线：
            <span v-for="c in dev.allowedConnections" :key="c" class="conn-tag">
              {{ CONNECTION_TYPE_LABEL[c] }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.device-lib {
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 12px;
  overflow: hidden;
}

.lib-title {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 10px;
  color: #e8f4ff;
}

.lib-count {
  font-size: 11px;
  color: var(--text-muted);
  margin: 8px 0;
}

.tool-section {
  margin-bottom: 10px;
  padding-bottom: 8px;
  border-bottom: 1px dashed rgba(129, 199, 132, 0.35);
}

.tool-section-title {
  font-size: 11px;
  font-weight: 600;
  color: #81c784;
  margin-bottom: 8px;
}

.device-list {
  flex: 1;
  overflow-y: auto;
}

.device-card {
  display: flex;
  gap: 10px;
  padding: 10px;
  margin-bottom: 8px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  background: var(--bg-panel);
  cursor: grab;
  transition: border-color 0.2s;

  &:hover {
    border-color: #4fc3f7;
  }

  &.tool-card:hover {
    border-color: #81c784;
  }
}

.photo {
  width: 52px;
  height: 52px;
  border-radius: 6px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
  background: rgba(0, 0, 0, 0.25);
}

.photo-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.photo.symbol-preview {
  background: #f4f1ea;
  border: 1px solid rgba(255, 255, 255, 0.12);
}

.photo.symbol-preview .photo-img {
  object-fit: contain;
  padding: 3px;
}

.photo-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.photo-label {
  font-size: 10px;
  color: rgba(255, 255, 255, 0.7);
}

.info {
  flex: 1;
  min-width: 0;
}

.name {
  font-size: 12px;
  font-weight: 600;
  margin-bottom: 4px;
}

.cat {
  font-size: 10px;
  color: var(--text-muted);
  margin-top: 4px;
}

.legend-hint,
.conn-hint {
  font-size: 10px;
  color: var(--text-muted);
  margin-top: 4px;
  line-height: 1.4;
}

.conn-tag {
  display: inline-block;
  margin-right: 4px;
  color: #4fc3f7;
}
</style>
