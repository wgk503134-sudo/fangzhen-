<script setup lang="ts">
import {
  TOPOLOGY_NODES,
  TOPOLOGY_LINKS,
  GROUP_POSITIONS,
} from '@/data/networkTopology';
import { useNetworkStore } from '@/stores/network';

const net = useNetworkStore();

const emit = defineEmits<{ selectGroup: [id: string] }>();

function nodePos(id: string) {
  return TOPOLOGY_NODES.find((n) => n.id === id);
}

function linkColor(type: string) {
  if (type === 'wan') return '#ef5350';
  if (type === 'vpn') return '#ffa726';
  if (type === 'lan') return '#4fc3f7';
  return '#66bb6a';
}

function nodeFill(type: string) {
  const map: Record<string, string> = {
    'cloud-platform': '#1565c0',
    wireguard: '#6a1b9a',
    'demo-host': '#00838f',
    switch: '#37474f',
    'ipc-hd': '#4fc3f7',
    'ipc-std': '#81d4fa',
    keyboard: '#66bb6a',
    decoder: '#ffa726',
    videowall: '#ab47bc',
  };
  return map[type] ?? '#546e7a';
}

function onGroupClick(id: string) {
  net.selectGroup(id);
  emit('selectGroup', id);
}
</script>

<template>
  <div class="topo-wrap">
    <svg viewBox="0 0 800 480" class="topo-svg">
      <!-- 6 组逻辑隔离域背景 -->
      <g v-for="(pos, gid) in GROUP_POSITIONS" :key="gid">
        <rect
          :x="pos.x - 42"
          :y="pos.y - 28"
          width="84"
          height="56"
          rx="6"
          :fill="net.groups.find(g => g.id === gid)?.color + '18'"
          :stroke="net.selectedGroupId === gid ? net.groups.find(g => g.id === gid)?.color : '#1a3050'"
          :stroke-width="net.selectedGroupId === gid ? 2 : 1"
          stroke-dasharray="4 2"
          class="group-zone"
          @click="onGroupClick(gid as string)"
        />
        <text
          :x="pos.x"
          :y="pos.y + 38"
          fill="#8ba3c7"
          font-size="9"
          text-anchor="middle"
        >逻辑隔离 · 组{{ net.groups.find(g => g.id === gid)?.groupIndex }}</text>
      </g>

      <!-- 连线 -->
      <line
        v-for="(link, i) in TOPOLOGY_LINKS"
        :key="i"
        :x1="nodePos(link.from)?.x ?? 0"
        :y1="nodePos(link.from)?.y ?? 0"
        :x2="nodePos(link.to)?.x ?? 0"
        :y2="nodePos(link.to)?.y ?? 0"
        :stroke="linkColor(link.type)"
        stroke-width="2"
        :stroke-dasharray="link.type === 'vpn' ? '6 3' : 'none'"
      />

      <!-- 交换机到 6 组 -->
      <line
        v-for="(pos, gid) in GROUP_POSITIONS"
        :key="'lg-' + gid"
        :x1="520"
        :y1="200"
        :x2="pos.x"
        :y2="pos.y - 28"
        stroke="#334155"
        stroke-width="1"
        stroke-dasharray="3 3"
        opacity="0.6"
      />

      <!-- 节点 -->
      <g
        v-for="node in TOPOLOGY_NODES"
        :key="node.id"
        :transform="`translate(${node.x}, ${node.y})`"
        class="topo-node"
      >
        <!-- videowall 4x3 grid -->
        <g v-if="node.type === 'videowall'">
          <rect x="-36" y="-28" width="72" height="48" rx="3" fill="#1a237e" stroke="#ab47bc" stroke-width="1.5" />
          <template v-for="r in 3" :key="'vr' + r">
            <rect
              v-for="c in 4"
              :key="'vc' + r + '-' + c"
              :x="-32 + (c - 1) * 16"
              :y="-24 + (r - 1) * 14"
              width="14"
              height="12"
              fill="none"
              stroke="#7e57c2"
              stroke-width="0.5"
            />
          </template>
        </g>
        <circle
          v-else-if="node.type === 'cloud-platform' || node.type === 'ipc-hd' || node.type === 'ipc-std'"
          r="22"
          :fill="nodeFill(node.type)"
          opacity="0.9"
        />
        <rect
          v-else
          x="-24" y="-18"
          width="48" height="36"
          rx="4"
          :fill="nodeFill(node.type)"
          opacity="0.9"
        />
        <text
          y="4"
          fill="#fff"
          font-size="8"
          text-anchor="middle"
          style="pointer-events: none"
        >
          <tspan v-for="(line, li) in node.label.split('\n')" :key="li" :x="0" :dy="li ? 10 : 0">{{ line }}</tspan>
        </text>
      </g>

      <!-- 图例 -->
      <g transform="translate(20, 440)">
        <text fill="#8ba3c7" font-size="10">— 公网</text>
        <line x1="50" y1="-3" x2="80" y2="-3" stroke="#ef5350" stroke-width="2" />
        <text x="90" fill="#8ba3c7" font-size="10">— VPN</text>
        <line x1="130" y1="-3" x2="160" y2="-3" stroke="#ffa726" stroke-width="2" stroke-dasharray="4 2" />
        <text x="170" fill="#8ba3c7" font-size="10">— 内网</text>
        <line x1="210" y1="-3" x2="240" y2="-3" stroke="#4fc3f7" stroke-width="2" />
        <text x="250" fill="#8ba3c7" font-size="10">— 组内</text>
        <line x1="290" y1="-3" x2="320" y2="-3" stroke="#66bb6a" stroke-width="2" />
      </g>
    </svg>
  </div>
</template>

<style scoped lang="scss">
.topo-wrap {
  flex: 1;
  background: #060d18;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  overflow: hidden;
}

.topo-svg {
  width: 100%;
  height: 100%;
  min-height: 400px;
}

.group-zone {
  cursor: pointer;
  transition: stroke-width 0.2s;
}

.topo-node {
  cursor: default;
}
</style>
