import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    path: '/training/:uploadId',
    name: 'TrainingViewer',
    component: () => import('@/views/TrainingViewer.vue'),
    meta: { title: '实训场景', standalone: true },
  },
  {
    path: '/',
    component: () => import('@/layouts/MainLayout.vue'),
    redirect: '/dashboard',
    children: [
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('@/views/Dashboard.vue'),
        meta: { title: '总览中心' },
      },
      {
        path: 'three-editor',
        name: 'ThreeEditor',
        component: () => import('@/views/ThreeDEditor.vue'),
        meta: { title: '3D 编辑器演示' },
      },
      {
        path: 'cad-editor',
        name: 'CadEditor',
        component: () => import('@/views/CadEditor.vue'),
        meta: { title: 'CAD 工程图纸演示' },
      },
      {
        path: 'network',
        name: 'Network',
        component: () => import('@/views/NetworkDemo.vue'),
        meta: { title: '虚实结合组网演示' },
      },
      {
        path: 'digital-twin',
        name: 'DigitalTwin',
        component: () => import('@/views/DigitalTwin.vue'),
        meta: { title: '数字孪生演示' },
      },
      {
        path: 'report',
        name: 'Report',
        component: () => import('@/views/ReportCenter.vue'),
        meta: { title: '演示报告中心' },
      },
    ],
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

export default router;
