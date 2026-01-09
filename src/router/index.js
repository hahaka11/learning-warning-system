import { createRouter, createWebHistory } from 'vue-router'
import Layout from '../layout/Layout.vue'
import Home from '../views/Home.vue'
import Dashboard from '../views/Dashboard.vue'
import Students from '../views/Students.vue'
import RiskBehaviorAnalysis from '../views/RiskBehaviorAnalysis.vue' 

const routes = [
  {
    path: '/',
    component: Layout,
    children: [
      { path: '', redirect: '/home' },
      { path: 'home', component: Home },
      { path: 'dashboard', component: Dashboard },
      { path: 'students', component: Students },
      { path: 'risk-behavior-analysis', component: RiskBehaviorAnalysis }
    ]
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

export default router
