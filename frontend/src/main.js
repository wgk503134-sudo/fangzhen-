import { createApp } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import App from './App.vue'
import NetworkDemo from './views/NetworkDemo.vue'

const routes = [
  { path: '/', redirect: '/network-demo' },
  { path: '/network-demo', name: 'NetworkDemo', component: NetworkDemo, meta: { title: '组网模块' } }
]

const router = createRouter({ history: createWebHistory(), routes })
router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} - 组网演示` : '组网演示'
})

createApp(App).use(router).mount('#app')
