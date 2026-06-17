/**
 * 组网模块最小路由片段 — 集成到 Vue Router 时使用
 * 完整平台见 01-platform-source/frontend/src/main.js
 */
import NetworkDemo from './src/views/NetworkDemo.vue'

export const networkRoute = {
  path: '/network-demo',
  name: 'NetworkDemo',
  component: NetworkDemo,
  meta: { title: '组网模块' }
}
