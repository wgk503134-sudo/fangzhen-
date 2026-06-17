<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { useThreeDemoStore } from '@/stores/threeDemo';
import {
  getSharedConnectableDeviceTypeOptions,
  getSharedPortTypeOptionsForDeviceType,
  SHARED_CABLE_TYPE_OPTIONS,
} from '@/data/sharedConnectionRules';
import { isDetailedTerminalRule } from '@/utils/threePortRules';

const three = useThreeDemoStore();

const deviceOptions = computed(() => getSharedConnectableDeviceTypeOptions());

const termFromDevice = ref('IPC');
const termFromPort = ref('eth');
const termToDevice = ref('SWITCH');
const termToPort = ref('lan');
const termCable = ref('network');
const termAllowed = ref(true);

const trayFromDevice = ref('IPC');
const trayToDevice = ref('SWITCH');
const trayCable = ref('network');
const trayRouting = ref('沿台架顶部走线');
const trayCapacity = ref(8);

const termFromPortOptions = computed(() =>
  getSharedPortTypeOptionsForDeviceType(termFromDevice.value),
);
const termToPortOptions = computed(() =>
  getSharedPortTypeOptionsForDeviceType(termToDevice.value),
);

function syncPortForDevice(deviceType: RefLike<string>, portRef: { value: string }) {
  const opts = getSharedPortTypeOptionsForDeviceType(deviceType.value);
  if (!opts.some((o) => o.value === portRef.value)) {
    portRef.value = opts[0]?.value ?? '';
  }
}

type RefLike<T> = { value: T };

watch(termFromDevice, () => {
  syncPortForDevice(termFromDevice, termFromPort);
});

watch(termToDevice, () => {
  syncPortForDevice(termToDevice, termToPort);
});

function submitTerminalRule() {
  if (!termFromPort.value || !termToPort.value) {
    ElMessage.warning('所选设备没有可用接口，请更换设备类型');
    return;
  }
  if (!termCable.value) {
    ElMessage.warning('请选择线缆类型');
    return;
  }
  if (termFromDevice.value === termToDevice.value && termFromPort.value === termToPort.value) {
    ElMessage.warning('请选择不同的设备或接口组合');
    return;
  }
  const rule = three.addTerminalRule({
    fromDeviceType: termFromDevice.value,
    fromPortType: termFromPort.value,
    toDeviceType: termToDevice.value,
    toPortType: termToPort.value,
    cableType: termCable.value,
    allowed: termAllowed.value,
  });
  if (rule) ElMessage.success('端子规则已生效');
  else ElMessage.warning('规则未保存，请检查设备与端子是否有效');
}

function submitCableTrayRule() {
  if (!trayRouting.value.trim()) {
    ElMessage.warning('请填写走线路径');
    return;
  }
  three.addCableTrayRule({
    fromDeviceType: trayFromDevice.value,
    toDeviceType: trayToDevice.value,
    cableType: trayCable.value,
    routing: trayRouting.value.trim(),
    capacity: trayCapacity.value,
  });
  ElMessage.success('线槽规则已生效');
}

function toggleTerminal(id: string) {
  const rule = three.terminalRules.find((r) => r.id === id);
  if (rule) three.configureTerminalRule(id, !rule.allowed);
}

function toggleTray(id: string) {
  const rule = three.cableTrayRules.find((r) => r.id === id);
  if (rule) three.configureCableTray(id, { enabled: !rule.enabled });
}
</script>

<template>
  <div class="conn-panel">
    <div class="section">
      <div class="section-title">配置端子规则</div>
      <p class="hint">
        与 CAD 编辑器共用端子/线槽规则（一处修改，两处同步）。接口随设备展示全部端子；线缆可自由搭配。
      </p>
      <div class="form-grid">
        <div class="form-row">
          <span>设备 A</span>
          <el-select v-model="termFromDevice" size="small">
            <el-option v-for="d in deviceOptions" :key="d.value" :label="d.label" :value="d.value" />
          </el-select>
        </div>
        <div class="form-row">
          <span>接口 A</span>
          <el-select
            v-model="termFromPort"
            size="small"
            :disabled="!termFromPortOptions.length"
            :placeholder="termFromPortOptions.length ? '选择接口' : '该设备无接口'"
          >
            <el-option
              v-for="p in termFromPortOptions"
              :key="p.value"
              :label="p.label"
              :value="p.value"
            />
          </el-select>
        </div>
        <div class="form-row">
          <span>设备 B</span>
          <el-select v-model="termToDevice" size="small">
            <el-option v-for="d in deviceOptions" :key="d.value" :label="d.label" :value="d.value" />
          </el-select>
        </div>
        <div class="form-row">
          <span>接口 B</span>
          <el-select
            v-model="termToPort"
            size="small"
            :disabled="!termToPortOptions.length"
            :placeholder="termToPortOptions.length ? '选择接口' : '该设备无接口'"
          >
            <el-option
              v-for="p in termToPortOptions"
              :key="p.value"
              :label="p.label"
              :value="p.value"
            />
          </el-select>
        </div>
        <div class="form-row">
          <span>线缆</span>
          <el-select v-model="termCable" size="small" placeholder="选择线缆">
            <el-option v-for="c in SHARED_CABLE_TYPE_OPTIONS" :key="c.value" :label="c.label" :value="c.value" />
          </el-select>
        </div>
        <div class="form-row">
          <span>策略</span>
          <el-radio-group v-model="termAllowed" size="small">
            <el-radio :value="true">允许</el-radio>
            <el-radio :value="false">禁止</el-radio>
          </el-radio-group>
        </div>
      </div>
      <el-button
        size="small"
        type="primary"
        style="width:100%;margin-top:8px"
        :disabled="!termFromPort || !termToPort || !termCable"
        @click="submitTerminalRule"
      >
        确定 · 规则生效
      </el-button>
    </div>

    <div class="section">
      <div class="section-title">已生效端子规则</div>
      <div v-if="!three.terminalRules.length" class="empty">暂无规则</div>
      <div v-for="r in three.terminalRules" :key="r.id" class="rule-row">
        <el-tag :type="r.allowed ? 'success' : 'danger'" size="small">
          {{ r.allowed ? '允许' : '禁止' }}
        </el-tag>
        <span class="rule-note">{{ r.note }}</span>
        <el-tag v-if="isDetailedTerminalRule(r)" size="small" type="info">自定义</el-tag>
        <div class="rule-actions">
          <el-switch
            :model-value="r.allowed"
            size="small"
            @change="toggleTerminal(r.id)"
          />
          <el-button size="small" text type="danger" @click="three.removeTerminalRule(r.id)">删</el-button>
        </div>
      </div>
    </div>

    <div class="section">
      <div class="section-title">配置线槽归置</div>
      <p class="hint">为指定设备对与线缆类型配置走线路径；场景已放置线槽时，走「线槽归置」将自动贴合线槽布局。</p>
      <div class="form-grid">
        <div class="form-row">
          <span>起点设备</span>
          <el-select v-model="trayFromDevice" size="small">
            <el-option v-for="d in deviceOptions" :key="d.value" :label="d.label" :value="d.value" />
          </el-select>
        </div>
        <div class="form-row">
          <span>终点设备</span>
          <el-select v-model="trayToDevice" size="small">
            <el-option v-for="d in deviceOptions" :key="d.value" :label="d.label" :value="d.value" />
          </el-select>
        </div>
        <div class="form-row">
          <span>线缆</span>
          <el-select v-model="trayCable" size="small">
            <el-option v-for="c in SHARED_CABLE_TYPE_OPTIONS" :key="c.value" :label="c.label" :value="c.value" />
          </el-select>
        </div>
        <div class="form-row">
          <span>走线路径</span>
          <el-input v-model="trayRouting" size="small" placeholder="沿台架顶部走线" />
        </div>
        <div class="form-row">
          <span>容量</span>
          <el-input-number v-model="trayCapacity" size="small" :min="1" :max="32" />
        </div>
      </div>
      <el-button size="small" type="primary" style="width:100%;margin-top:8px" @click="submitCableTrayRule">
        确定 · 线槽生效
      </el-button>
    </div>

    <div class="section">
      <div class="section-title">已生效线槽规则</div>
      <div v-for="r in three.cableTrayRules" :key="r.id" class="rule-row tray">
        <el-tag :type="r.enabled ? 'success' : 'info'" size="small">
          {{ r.enabled ? '启用' : '停用' }}
        </el-tag>
        <div class="tray-body">
          <strong>{{ r.name }}</strong>
          <span class="muted">{{ r.routing }} · 容量 {{ r.capacity }}</span>
          <span v-if="r.fromDeviceType" class="muted">
            {{ r.fromDeviceType }} → {{ r.toDeviceType }} · {{ r.cableType }}
          </span>
        </div>
        <div class="rule-actions">
          <el-switch :model-value="r.enabled" size="small" @change="toggleTray(r.id)" />
          <el-button size="small" text type="danger" @click="three.removeCableTrayRule(r.id)">删</el-button>
        </div>
      </div>
    </div>

    <div class="flags">
      <el-tag v-for="(v, k) in three.wiringFlags" :key="k" :type="v ? 'success' : 'info'" size="small">
        {{ k }}: {{ v ? '✓' : '—' }}
      </el-tag>
    </div>
  </div>
</template>

<style scoped lang="scss">
.conn-panel {
  padding: 8px 12px;
  font-size: 11px;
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
  margin-bottom: 6px;
}

.hint {
  color: var(--text-muted);
  font-size: 10px;
  margin: 0 0 8px;
  line-height: 1.4;
}

.tool-hint {
  display: block;
  margin-top: 4px;
  color: #81c784;
}

.field-hint {
  margin: 0 0 4px 64px;
  font-size: 10px;
  color: var(--text-muted);
  line-height: 1.35;

  .warn {
    color: #ffb74d;
  }
}

.form-grid {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-row {
  display: grid;
  grid-template-columns: 64px 1fr;
  align-items: center;
  gap: 6px;
  color: var(--text-muted);
}

.rule-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 6px 0;
  color: #8ba3c7;

  &.tray {
    align-items: flex-start;
  }
}

.rule-note {
  flex: 1;
  min-width: 120px;
}

.rule-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
}

.tray-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;

  strong {
    color: #e8f4ff;
    font-size: 11px;
  }
}

.muted {
  color: var(--text-muted);
  font-size: 10px;
}

.empty {
  color: var(--text-muted);
  font-size: 10px;
}

.flags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 4px;
}
</style>
