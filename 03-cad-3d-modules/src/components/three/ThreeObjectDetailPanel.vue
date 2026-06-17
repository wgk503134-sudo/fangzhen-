<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { useThreeDemoStore } from '@/stores/threeDemo';
import { getDeviceTypeForSceneObject } from '@/utils/sceneObjectDeviceType';
import { findToolByDeviceType, isSceneToolObject } from '@/data/toolModels';
import {
  CABLE_TYPES,
  filterPortsForConnection,
  suggestPortsFromTerminalRules,
  connectionMatchesPreview,
} from '@/utils/threePortRules';
import { getTrayRoutingHint, sceneHasCableTray } from '@/utils/threeCableTrayRouting';

const three = useThreeDemoStore();

const selected = computed(() =>
  three.sceneObjects.find((o) => o.id === three.selectedObjectId),
);

const fromId = ref('');
const fromPortId = ref('');
const toId = ref('');
const toPortId = ref('');
const cableType = ref('network');
const pathMode = ref<'direct' | 'tray'>('direct');

const trayRoutingHint = computed(() => getTrayRoutingHint(three.sceneObjects));

watch(
  () => sceneHasCableTray(three.sceneObjects),
  (hasTray) => {
    if (hasTray && pathMode.value === 'direct') {
      pathMode.value = 'tray';
    }
  },
  { immediate: true },
);

const fromObj = computed(() => three.sceneObjects.find((o) => o.id === fromId.value));
const toObj = computed(() => three.sceneObjects.find((o) => o.id === toId.value));

function isToolObject(obj: typeof fromObj.value) {
  return isSceneToolObject(obj ?? undefined);
}

const wireUsesTool = computed(() => isToolObject(fromObj.value) || isToolObject(toObj.value));

const canAddWire = computed(() => {
  if (!fromId.value || !toId.value) return false;
  if (wireUsesTool.value) return true;
  return !!(fromPortId.value && toPortId.value && three.terminalRules.length);
});

const fromPortOptions = computed(() => {
  if (!fromObj.value) return [];
  const fromDev = getDeviceTypeForSceneObject(fromObj.value);
  const toDev = toObj.value ? getDeviceTypeForSceneObject(toObj.value) : undefined;
  return filterPortsForConnection(
    fromObj.value.ports,
    fromDev,
    toDev,
    'from',
    cableType.value,
    three.terminalRules,
  );
});
const toPortOptions = computed(() => {
  if (!toObj.value) return [];
  const toDev = getDeviceTypeForSceneObject(toObj.value);
  const fromDev = fromObj.value ? getDeviceTypeForSceneObject(fromObj.value) : undefined;
  return filterPortsForConnection(
    toObj.value.ports,
    toDev,
    fromDev,
    'to',
    cableType.value,
    three.terminalRules,
  );
});

const wireRuleHint = computed(() => {
  if (!three.terminalRules.length) {
    return '尚未配置端子规则，请先在「端子规则」面板添加规则后再接线';
  }
  if (!fromObj.value || !toObj.value || !fromPortId.value || !toPortId.value) return '';
  return connectionMatchesPreview(
    getDeviceTypeForSceneObject(fromObj.value),
    getDeviceTypeForSceneObject(toObj.value),
    fromObj.value.ports.find((p) => p.id === fromPortId.value),
    toObj.value.ports.find((p) => p.id === toPortId.value),
    cableType.value,
    three.terminalRules,
  );
});

function syncPortsForCable() {
  if (wireUsesTool.value) {
    fromPortId.value = '';
    toPortId.value = '';
    return;
  }
  if (!fromObj.value || !toObj.value) return;
  const fromDev = getDeviceTypeForSceneObject(fromObj.value);
  const toDev = getDeviceTypeForSceneObject(toObj.value);
  const suggested = suggestPortsFromTerminalRules(
    fromDev,
    toDev,
    fromObj.value.ports,
    toObj.value.ports,
    cableType.value,
    three.terminalRules,
  );
  if (suggested) {
    fromPortId.value = suggested.fromPortId;
    toPortId.value = suggested.toPortId;
    return;
  }
  const fromOpts = filterPortsForConnection(
    fromObj.value.ports,
    fromDev,
    toDev,
    'from',
    cableType.value,
    three.terminalRules,
  );
  const toOpts = filterPortsForConnection(
    toObj.value.ports,
    toDev,
    fromDev,
    'to',
    cableType.value,
    three.terminalRules,
  );
  if (!fromOpts.some((p) => p.id === fromPortId.value)) {
    fromPortId.value = fromOpts[0]?.id ?? '';
  }
  if (!toOpts.some((p) => p.id === toPortId.value)) {
    toPortId.value = toOpts[0]?.id ?? '';
  }
}

watch(cableType, syncPortsForCable);
watch([fromId, toId], syncPortsForCable);

watch(
  () => three.sceneObjects.length,
  (len) => {
    if (len > 0) return;
    fromId.value = '';
    toId.value = '';
    fromPortId.value = '';
    toPortId.value = '';
  },
);

watch(
  () => three.selectedObjectId,
  (id) => {
    if (id) return;
    if (!three.sceneObjects.some((o) => o.id === fromId.value)) {
      fromId.value = '';
      fromPortId.value = '';
    }
  },
);

function syncFromSelected() {
  if (selected.value) {
    fromId.value = selected.value.id;
    syncPortsForCable();
  }
}

function addWire() {
  const result = three.addConnection(
    fromId.value,
    toId.value,
    cableType.value,
    fromPortId.value,
    toPortId.value,
    pathMode.value,
  );
  if (!result || !result.conn) {
    ElMessage.warning(result?.message ?? '请选择设备');
    return;
  }
  ElMessage.success(result.message);
}

function onModifyWire(id: string, wireType: string) {
  three.modifyConnection(id, wireType);
  ElMessage.success('连线线型已更新');
}
</script>

<template>
  <div class="detail-panel">
    <div class="section">
      <div class="section-title">场景对象（{{ three.sceneObjects.length }}）</div>
      <div
        v-for="obj in three.sceneObjects"
        :key="obj.id"
        class="obj-row"
        :class="{ active: three.selectedObjectId === obj.id }"
        @click="three.selectObject(obj.id)"
      >
        <span class="name">{{ obj.name }}</span>
        <el-tag v-if="obj.recognizedToolId" size="small" type="success">工具</el-tag>
        <el-tag v-else size="small" type="info">{{ obj.category }}</el-tag>
      </div>
    </div>

    <div v-if="selected" class="section">
      <div class="section-title">选中对象详情</div>
      <div class="kv"><span>名称</span><strong>{{ selected.name }}</strong></div>
      <div class="kv"><span>类型</span>{{ getDeviceTypeForSceneObject(selected) }}</div>
      <div v-if="selected.recognizedToolId" class="kv">
        <span>工具</span>{{ findToolByDeviceType(selected.deviceType ?? '')?.name ?? selected.recognizedToolId }}
      </div>
      <div class="kv"><span>来源</span>{{ selected.modelSource === 'glb' ? 'GLB 模型' : '程序化模型' }}</div>
      <div v-if="selected.isCustom && selected.customFileName" class="kv">
        <span>文件</span>{{ selected.customFileName }}
      </div>
      <div class="kv">
        <span>位置</span>
        {{ selected.position.x.toFixed(2) }}, {{ selected.position.y.toFixed(2) }}, {{ selected.position.z.toFixed(2) }}
      </div>
      <div class="kv">
        <span>旋转</span>
        {{ selected.rotation.x.toFixed(2) }}, {{ selected.rotation.y.toFixed(2) }}, {{ selected.rotation.z.toFixed(2) }}
      </div>
      <div class="kv">
        <span>缩放</span>
        {{ selected.scale.x.toFixed(2) }} × {{ selected.scale.y.toFixed(2) }} × {{ selected.scale.z.toFixed(2) }}
      </div>

      <div v-if="selected.ports.length && !isToolObject(selected)" class="sub-title">设备接口（{{ selected.ports.length }}）</div>
      <div v-if="selected.ports.length && !isToolObject(selected)" v-for="p in selected.ports" :key="p.id" class="port-row">
        <span class="dot" />
        <span>{{ p.label }}</span>
        <el-tag size="small">{{ p.portType }}</el-tag>
      </div>
    </div>

    <div class="section">
      <div class="section-title">{{ wireUsesTool ? '设备连线' : '接口连线' }}</div>
      <p class="hint">
        <template v-if="wireUsesTool">施工工具按 GLB 模型本体连线，无需选择端子或触点。</template>
        <template v-else>接线须匹配「端子规则」中已生效的配置；删除全部规则后将无法连线。</template>
      </p>
      <el-button size="small" text type="primary" @click="syncFromSelected">使用当前选中为起点</el-button>
      <div class="form-row">
        <span>起点设备</span>
        <el-select v-model="fromId" size="small" filterable>
          <el-option v-for="o in three.sceneObjects" :key="o.id" :label="o.name" :value="o.id" />
        </el-select>
      </div>
      <div class="form-row">
        <span>线缆类型</span>
        <el-select v-model="cableType" size="small">
          <el-option v-for="c in CABLE_TYPES" :key="c.value" :label="c.label" :value="c.value" />
        </el-select>
      </div>
      <div v-if="!wireUsesTool" class="form-row">
        <span>起点接口</span>
        <el-select
          v-model="fromPortId"
          size="small"
          :disabled="!fromPortOptions.length"
          :placeholder="fromPortOptions.length ? '选择接口' : '该线缆无可用接口'"
        >
          <el-option
            v-for="p in fromPortOptions"
            :key="p.id"
            :label="`${p.label} (${p.portType})`"
            :value="p.id"
          />
        </el-select>
      </div>
      <div class="form-row">
        <span>终点设备</span>
        <el-select v-model="toId" size="small" filterable>
          <el-option v-for="o in three.sceneObjects" :key="o.id" :label="o.name" :value="o.id" />
        </el-select>
      </div>
      <div v-if="!wireUsesTool" class="form-row">
        <span>终点接口</span>
        <el-select
          v-model="toPortId"
          size="small"
          :disabled="!toPortOptions.length"
          :placeholder="toPortOptions.length ? '选择接口' : '该线缆无可用接口'"
        >
          <el-option
            v-for="p in toPortOptions"
            :key="p.id"
            :label="`${p.label} (${p.portType})`"
            :value="p.id"
          />
        </el-select>
      </div>
      <div class="form-row">
        <span>走线路径</span>
        <el-select v-model="pathMode" size="small">
          <el-option label="直连" value="direct" />
          <el-option label="线槽归置" value="tray" />
        </el-select>
      </div>
      <p v-if="trayRoutingHint" class="rule-hint" :class="{ ok: sceneHasCableTray(three.sceneObjects) }">
        {{ trayRoutingHint }}
      </p>
      <p v-if="wireRuleHint" class="rule-hint" :class="{ ok: wireRuleHint.startsWith('✓') }">
        {{ wireRuleHint }}
      </p>
      <el-button
        size="small"
        type="primary"
        style="width:100%;margin-top:8px"
        :disabled="!canAddWire"
        @click="addWire"
      >
        {{ wireUsesTool ? '建立设备连线' : '建立接口连线' }}
      </el-button>

      <div class="sub-title" style="margin-top:12px">连线列表（{{ three.connections.length }}）</div>
      <div v-for="c in three.connections" :key="c.id" class="conn-row">
        <el-tag type="success" size="small">合规</el-tag>
        <span class="conn-label">{{ c.label }}</span>
        <el-select
          :model-value="c.wireType"
          size="small"
          class="wire-select"
          @change="(v: string) => onModifyWire(c.id, v)"
        >
          <el-option v-for="t in CABLE_TYPES" :key="t.value" :label="t.label" :value="t.value" />
        </el-select>
        <el-button size="small" text type="danger" @click="three.deleteConnection(c.id)">删</el-button>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.detail-panel {
  padding: 10px 12px;
  font-size: 12px;
  height: 100%;
  overflow-y: auto;
}

.section {
  margin-bottom: 14px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border-color);
}

.section-title {
  font-weight: 600;
  color: #e8f4ff;
  margin-bottom: 8px;
}

.hint {
  font-size: 10px;
  color: var(--text-muted);
  line-height: 1.4;
  margin: 0 0 8px;
}

.rule-hint {
  font-size: 10px;
  color: #ffb74d;
  margin: 8px 0 0;
  line-height: 1.4;

  &.ok {
    color: #66bb6a;
  }
}

.sub-title {
  font-size: 11px;
  color: #4fc3f7;
  margin: 8px 0 6px;
}

.obj-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 8px;
  margin-bottom: 4px;
  border-radius: 4px;
  cursor: pointer;
  border: 1px solid transparent;

  &.active {
    border-color: #4fc3f7;
    background: rgba(79, 195, 247, 0.1);
  }

  .name {
    color: #8ba3c7;
  }
}

.kv {
  display: flex;
  justify-content: space-between;
  padding: 3px 0;
  color: #8ba3c7;
  font-size: 11px;

  strong {
    color: #e8f4ff;
  }
}

.port-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
  color: #8ba3c7;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #4fc3f7;
  box-shadow: 0 0 6px #4fc3f7;
}

.form-row {
  display: grid;
  grid-template-columns: 72px 1fr;
  align-items: center;
  gap: 6px;
  margin-bottom: 6px;
  color: var(--text-muted);
}

.conn-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 0;
}

.conn-label {
  flex: 1;
  min-width: 0;
  font-size: 10px;
  color: #8ba3c7;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.wire-select {
  width: 76px;
  flex-shrink: 0;
}
</style>
