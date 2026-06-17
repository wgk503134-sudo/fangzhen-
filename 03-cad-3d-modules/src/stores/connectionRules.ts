import { defineStore } from 'pinia';
import { ref } from 'vue';
import {
  DEFAULT_SHARED_TERMINAL_RULES,
  DEFAULT_SHARED_CABLE_TRAY_RULES,
  normalizeTerminalRule,
  normalizeTerminalRules,
  normalizeCableTrayRule,
  migrateLegacyTrayRules,
  validateSharedTerminalRulePorts,
  type SharedTerminalRule,
  type SharedCableTrayRule,
} from '@/data/sharedConnectionRules';
import { formatTerminalRuleNote } from '@/utils/threePortRules';

const STORAGE_KEY = 'sec-sim-connection-rules-v1';
const THREE_STORAGE_KEY = 'sec-sim-three-demo-v1';

function genId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

interface PersistedConnectionRules {
  terminalRules: SharedTerminalRule[];
  cableTrayRules: SharedCableTrayRule[];
}

function loadFromThreeLegacy(): PersistedConnectionRules | null {
  try {
    const raw = localStorage.getItem(THREE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      terminalRules?: SharedTerminalRule[];
      cableTrayRules?: SharedCableTrayRule[];
    };
    if (!parsed.terminalRules?.length && !parsed.cableTrayRules?.length) return null;
    return {
      terminalRules: normalizeTerminalRules(
        parsed.terminalRules ?? DEFAULT_SHARED_TERMINAL_RULES,
      ),
      cableTrayRules: migrateLegacyTrayRules(
        parsed.cableTrayRules ?? DEFAULT_SHARED_CABLE_TRAY_RULES,
      ),
    };
  } catch {
    return null;
  }
}

function loadInitial(): PersistedConnectionRules {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedConnectionRules;
      return {
        terminalRules: normalizeTerminalRules(
          parsed.terminalRules ?? DEFAULT_SHARED_TERMINAL_RULES,
        ),
        cableTrayRules: migrateLegacyTrayRules(
          parsed.cableTrayRules ?? DEFAULT_SHARED_CABLE_TRAY_RULES,
        ),
      };
    }
  } catch {
    /* fall through */
  }
  const legacy = loadFromThreeLegacy();
  if (legacy) return legacy;
  return {
    terminalRules: normalizeTerminalRules(
      JSON.parse(JSON.stringify(DEFAULT_SHARED_TERMINAL_RULES)),
    ),
    cableTrayRules: migrateLegacyTrayRules(
      JSON.parse(JSON.stringify(DEFAULT_SHARED_CABLE_TRAY_RULES)),
    ),
  };
}

export const useConnectionRulesStore = defineStore('connectionRules', () => {
  const initial = loadInitial();
  const terminalRules = ref<SharedTerminalRule[]>(initial.terminalRules);
  const cableTrayRules = ref<SharedCableTrayRule[]>(initial.cableTrayRules);

  function persist() {
    const state: PersistedConnectionRules = {
      terminalRules: terminalRules.value,
      cableTrayRules: cableTrayRules.value,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function addTerminalRule(input: {
    fromDeviceType: string;
    fromPortType: string;
    toDeviceType: string;
    toPortType: string;
    cableType: string;
    allowed?: boolean;
  }) {
    const portCheck = validateSharedTerminalRulePorts(input);
    if (!portCheck.valid) {
      return { rule: null as SharedTerminalRule | null, message: portCheck.message };
    }
    const note = formatTerminalRuleNote(input);
    const rule = normalizeTerminalRule({
      id: genId('term'),
      fromType: input.fromDeviceType,
      toType: input.toDeviceType,
      fromDeviceType: input.fromDeviceType,
      toDeviceType: input.toDeviceType,
      fromPortType: input.fromPortType,
      toPortType: input.toPortType,
      cableType: input.cableType,
      allowed: input.allowed ?? true,
      note,
    });
    terminalRules.value.push(rule);
    persist();
    return { rule, message: note };
  }

  function removeTerminalRule(id: string) {
    const rule = terminalRules.value.find((r) => r.id === id);
    terminalRules.value = terminalRules.value.filter((r) => r.id !== id);
    persist();
    return rule ?? null;
  }

  function configureTerminalRule(id: string, allowed: boolean) {
    const rule = terminalRules.value.find((r) => r.id === id);
    if (!rule) return null;
    rule.allowed = allowed;
    persist();
    return rule;
  }

  function addCableTrayRule(input: {
    fromDeviceType: string;
    toDeviceType: string;
    cableType: string;
    routing: string;
    capacity?: number;
    name?: string;
  }) {
    const rule = normalizeCableTrayRule({
      id: genId('tray'),
      name: input.name ?? `${input.fromDeviceType}→${input.toDeviceType} 线槽`,
      routing: input.routing,
      capacity: input.capacity ?? 8,
      enabled: true,
      fromDeviceType: input.fromDeviceType,
      toDeviceType: input.toDeviceType,
      cableType: input.cableType,
    });
    cableTrayRules.value.push(rule);
    persist();
    return rule;
  }

  function removeCableTrayRule(id: string) {
    const rule = cableTrayRules.value.find((r) => r.id === id);
    cableTrayRules.value = cableTrayRules.value.filter((r) => r.id !== id);
    persist();
    return rule ?? null;
  }

  function configureCableTray(id: string, patch: Partial<SharedCableTrayRule>) {
    const rule = cableTrayRules.value.find((r) => r.id === id);
    if (!rule) return null;
    Object.assign(rule, patch);
    persist();
    return rule;
  }

  function replaceFromLegacy(state: {
    terminalRules?: SharedTerminalRule[];
    cableTrayRules?: SharedCableTrayRule[];
  }) {
    if (state.terminalRules) {
      terminalRules.value = normalizeTerminalRules(state.terminalRules);
    }
    if (state.cableTrayRules) {
      cableTrayRules.value = migrateLegacyTrayRules(state.cableTrayRules);
    }
    persist();
  }

  function resetToDefaults() {
    terminalRules.value = normalizeTerminalRules(
      JSON.parse(JSON.stringify(DEFAULT_SHARED_TERMINAL_RULES)),
    );
    cableTrayRules.value = migrateLegacyTrayRules(
      JSON.parse(JSON.stringify(DEFAULT_SHARED_CABLE_TRAY_RULES)),
    );
    persist();
  }

  function clearAll() {
    terminalRules.value = [];
    cableTrayRules.value = [];
    persist();
  }

  return {
    terminalRules,
    cableTrayRules,
    persist,
    addTerminalRule,
    removeTerminalRule,
    configureTerminalRule,
    addCableTrayRule,
    removeCableTrayRule,
    configureCableTray,
    replaceFromLegacy,
    resetToDefaults,
    clearAll,
  };
});
