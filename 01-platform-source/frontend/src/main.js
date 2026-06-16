import { createApp } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import App from './App.vue'
import Dashboard from './views/Dashboard.vue'
import ToolsCheck from './views/ToolsCheck.vue'
import ThreeDDemo from './views/ThreeDDemo.vue'
import CadDemo from './views/CadDemo.vue'
import NetworkDemo from './views/NetworkDemo.vue'
import SurveillanceDemo from './views/SurveillanceDemo.vue'

const routes = [
  { path: '/', name: 'Dashboard', component: Dashboard, meta: { title: '首页' } },
  { path: '/tools-check', name: 'ToolsCheck', component: ToolsCheck, meta: { title: '工具检测' } },
  { path: '/3d-demo', name: 'ThreeDDemo', component: ThreeDDemo, meta: { title: '3D 模块' } },
  { path: '/cad-demo', name: 'CadDemo', component: CadDemo, meta: { title: 'CAD 模块' } },
  { path: '/network-demo', name: 'NetworkDemo', component: NetworkDemo, meta: { title: '组网模块' } },
  { path: '/surveillance-demo', name: 'SurveillanceDemo', component: SurveillanceDemo, meta: { title: '监控实训' } }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} - 招标演示平台` : '招标演示平台'
})

const app = createApp(App)
app.use(router)
app.mount('#app')
