import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import {
  TOOL_DEVICE_TYPE_LABELS,
  findToolByDeviceType,
  type ToolModelDefinition,
} from '@/data/toolModels';

const STORAGE_KEY = 'sec-sim-scene-tools-v1';

export interface RegisteredSceneTool {
  deviceType: string;
  toolId: string;
  name: string;
  /** 3D / CAD / both */
  sources: Array<'3d' | 'cad'>;
  updatedAt: string;
}

interface PersistedState {
  tools: RegisteredSceneTool[];
}

function loadPersisted(): RegisteredSceneTool[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PersistedState;
    return parsed.tools ?? [];
  } catch {
    return [];
  }
}

export const useSceneToolRegistry = defineStore('sceneToolRegistry', () => {
  const tools = ref<RegisteredSceneTool[]>(loadPersisted());

  function persist() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ tools: tools.value }));
  }

  function register(def: ToolModelDefinition, source: '3d' | 'cad') {
    const existing = tools.value.find((t) => t.deviceType === def.deviceType);
    if (existing) {
      if (!existing.sources.includes(source)) {
        existing.sources.push(source);
      }
      existing.name = def.name;
      existing.updatedAt = new Date().toISOString();
    } else {
      tools.value.push({
        deviceType: def.deviceType,
        toolId: def.id,
        name: def.name,
        sources: [source],
        updatedAt: new Date().toISOString(),
      });
    }
    persist();
  }

  function registerByDeviceType(deviceType: string, source: '3d' | 'cad') {
    const def = findToolByDeviceType(deviceType);
    if (def) register(def, source);
  }

  function unregisterDeviceType(deviceType: string, source: '3d' | 'cad') {
    const idx = tools.value.findIndex((t) => t.deviceType === deviceType);
    if (idx < 0) return;
    const entry = tools.value[idx];
    entry.sources = entry.sources.filter((s) => s !== source);
    if (entry.sources.length === 0) {
      tools.value.splice(idx, 1);
    }
    persist();
  }

  /** 按来源同步：场景内仍存在的工具保持注册，移除的从该来源注销 */
  function syncSourceDeviceTypes(deviceTypes: string[], source: '3d' | 'cad') {
    const active = new Set(
      deviceTypes.filter((dt) => findToolByDeviceType(dt)),
    );
    for (const dt of active) {
      registerByDeviceType(dt, source);
    }
    for (const entry of [...tools.value]) {
      if (!findToolByDeviceType(entry.deviceType)) continue;
      if (active.has(entry.deviceType)) continue;
      if (entry.sources.includes(source)) {
        unregisterDeviceType(entry.deviceType, source);
      }
    }
  }

  function clearAll() {
    tools.value = [];
    persist();
  }

  const registeredDeviceTypes = computed(() => tools.value.map((t) => t.deviceType));

  const connectableOptions = computed(() =>
    tools.value.map((t) => ({
      value: t.deviceType,
      label: `${t.name}（${t.deviceType}）`,
    })),
  );

  function getLabel(deviceType: string): string {
    return (
      tools.value.find((t) => t.deviceType === deviceType)?.name ??
      TOOL_DEVICE_TYPE_LABELS[deviceType] ??
      deviceType
    );
  }

  return {
    tools,
    registeredDeviceTypes,
    connectableOptions,
    register,
    registerByDeviceType,
    unregisterDeviceType,
    syncSourceDeviceTypes,
    clearAll,
    getLabel,
    persist,
  };
});
