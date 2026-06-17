<script setup lang="ts">
import { ref } from 'vue';
import { useThreeDemoStore, GRID_SNAP_SIZE } from '@/stores/threeDemo';

export type TransformMode = 'select' | 'translate' | 'rotate' | 'scale';

const emit = defineEmits<{
  mode: [TransformMode];
  delete: [];
  duplicate: [];
  alignRack: [];
  alignGround: [];
  alignCenter: [];
  resetCamera: [];
  clearScene: [];
  togglePorts: [boolean];
  toggleLabels: [boolean];
}>();

const three = useThreeDemoStore();
const transformMode = ref<TransformMode>('translate');
const showPorts = ref(true);
const showLabels = ref(true);

function setMode(m: TransformMode) {
  transformMode.value = m;
  emit('mode', m);
}

function togglePorts() {
  showPorts.value = !showPorts.value;
  emit('togglePorts', showPorts.value);
}

function toggleLabels() {
  showLabels.value = !showLabels.value;
  emit('toggleLabels', showLabels.value);
}

function toggleConnect() {
  three.setConnectMode(!three.connectMode);
}
</script>

<template>
  <div class="editor-toolbar">
    <el-button-group size="small">
      <el-button :type="transformMode === 'select' ? 'primary' : 'default'" @click="setMode('select')">选择</el-button>
      <el-button :type="transformMode === 'translate' ? 'primary' : 'default'" @click="setMode('translate')">移动</el-button>
      <el-button :type="transformMode === 'rotate' ? 'primary' : 'default'" @click="setMode('rotate')">旋转</el-button>
      <el-button :type="transformMode === 'scale' ? 'primary' : 'default'" @click="setMode('scale')">缩放</el-button>
    </el-button-group>
    <el-divider direction="vertical" />
    <el-button size="small" :type="three.connectMode ? 'warning' : 'default'" @click="toggleConnect">
      {{ three.connectMode ? '连线中…' : '连线' }}
    </el-button>
    <el-button size="small" @click="emit('alignRack')">对齐台架</el-button>
    <el-button size="small" @click="emit('alignGround')">贴地</el-button>
    <el-button size="small" @click="emit('alignCenter')">居中</el-button>
    <el-button
      size="small"
      :type="three.gridSnapEnabled ? 'success' : 'default'"
      @click="three.toggleGridSnap()"
    >
      网格 {{ GRID_SNAP_SIZE }}m
    </el-button>
    <el-divider direction="vertical" />
    <el-button size="small" @click="emit('duplicate')">复制</el-button>
    <el-button size="small" type="danger" plain @click="emit('delete')">删除</el-button>
    <el-button size="small" type="warning" plain @click="emit('clearScene')">清空场景</el-button>
    <el-divider direction="vertical" />
    <el-button size="small" :type="showPorts ? 'success' : 'default'" @click="togglePorts">接口</el-button>
    <el-button size="small" :type="showLabels ? 'success' : 'default'" @click="toggleLabels">标签</el-button>
    <el-button size="small" @click="emit('resetCamera')">重置视角</el-button>
  </div>
</template>

<style scoped lang="scss">
.editor-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--border-color);
  background: rgba(12, 24, 41, 0.85);
}
</style>
