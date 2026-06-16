<template>
  <footer class="cad-tabs">
    <div class="tab-group">
      <span class="tab active">📄 图纸 1</span>
      <span class="tab">图纸 2</span>
      <span class="tab" @click="$emit('drawingNew')">+ 新建</span>
    </div>
    <div class="tab-status">
      <span class="ts-item" title="对象数">📦 {{ objectCount }} 对象</span>
      <span class="ts-item" title="图层数">📑 {{ layerCount }} 图层</span>
      <span class="ts-item" title="设备数">🖥 {{ deviceCount }} 设备</span>
      <span class="ts-item" title="连线数">🔌 {{ wireCount }} 连线</span>
      <span v-if="zoom !== undefined" class="ts-item" title="缩放">🔍 {{ Math.round(zoom * 100) }}%</span>
    </div>
  </footer>
</template>

<script>
export default {
  name: 'CadBottomBar',
  props: {
    objectCount: Number, layerCount: Number,
    deviceCount: Number, wireCount: Number,
    zoom: Number
  },
  emits: ['drawingNew']
}
</script>

<style scoped>
.cad-tabs {
  display: flex; gap: 0; align-items: center; justify-content: space-between;
  background: #f0f2f5; padding: 2px 8px 0; height: 28px; min-height: 28px;
  border-top: 1px solid #dce0e4;
}
.tab-group { display: flex; gap: 2px; }
.tab {
  padding: 3px 14px; font-size: 11px; background: #dce0e4;
  border-radius: 4px 4px 0 0; cursor: pointer; color: #666;
  transition: all 0.1s; font-weight: 500;
}
.tab:hover { background: #e8ecf2; }
.tab.active { background: #fff; color: #2c3e50; font-weight: 700; border: 1px solid #dce0e4; border-bottom-color: #fff; }
.tab-status { display: flex; gap: 12px; align-items: center; padding-right: 4px; }
.ts-item { font-size: 10px; color: #888; font-weight: 500; white-space: nowrap; }
</style>
