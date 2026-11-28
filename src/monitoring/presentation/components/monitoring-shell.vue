<script setup>
import { useRouter } from 'vue-router'
import { onMounted, onUnmounted, ref } from 'vue'
import { currentUser, signOut } from '../../../iam/application/iam-session.js'
import { createAlertingBackendRepository } from '../../../alerting/infrastructure/alerting-backend-repository.js'
import { useFakeApi } from '../../../shared/infrastructure/api-mode.js'
import OperationalNav from './operational-nav.vue'
import './monitoring.css'

const router = useRouter()
const criticalAlert = ref(null)
const seenCriticalIds = new Set()
let alertTimer
const alertApi = !useFakeApi && typeof window !== 'undefined'
  ? createAlertingBackendRepository({
    baseUrl: import.meta.env?.VITE_ALERTING_API_URL || new URL('/api/', window.location.origin).href,
    getCompanyId: () => currentUser.value?.companyId,
  }) : null

async function checkCriticalAlerts() {
  if (currentUser.value?.roleId !== 'site_director' || !alertApi) return
  try {
    const alerts = (await alertApi.listAlerts()).filter((alert) => alert.risk === 'critical')
    const newest = alerts.find((alert) => !seenCriticalIds.has(alert.id))
    alerts.forEach((alert) => seenCriticalIds.add(alert.id))
    if (newest) criticalAlert.value = newest
  } catch { /* The alerts page displays connection errors when opened. */ }
}
onMounted(() => {
  checkCriticalAlerts()
  alertTimer = setInterval(checkCriticalAlerts, 30000)
})
onUnmounted(() => clearInterval(alertTimer))

async function leave() {
  await signOut()
  await router.push('/iam/login')
}
</script>

<template>
  <div class="monitoring-app">
    <aside class="monitoring-sidebar">
      <RouterLink class="monitoring-brand" to="/projects"><span class="monitoring-brand-mark"><i class="pi pi-leaf" aria-hidden="true"></i></span><span><strong>EcoRoad</strong><small>INFRAESTRUCTURA Y ENTORNO</small></span></RouterLink>
      <OperationalNav nav-class="monitoring-nav" divider-class="monitoring-nav-divider" />
      <div class="monitoring-sidebar-footer">EcoRoad · {{ useFakeApi ? 'Datos de demostración' : 'Datos del backend' }}</div>
    </aside>
    <div class="monitoring-workspace">
      <header class="monitoring-topbar">
        <div class="monitoring-breadcrumb">EcoRoad <i class="pi pi-angle-right" aria-hidden="true"></i> <strong>{{ $route.meta.title || 'Monitoreo ambiental' }}</strong></div>
        <div class="monitoring-user">
          <span class="monitoring-avatar"><i class="pi pi-user" aria-hidden="true"></i></span>
          <span><strong>{{ currentUser?.name || 'Equipo EcoRoad' }}</strong><small>{{ currentUser?.email || (useFakeApi ? 'Entorno de demostración' : 'Sin sesión') }}</small></span>
          <button type="button" class="iam-signout" @click="leave">Salir</button>
        </div>
      </header>
      <div v-if="criticalAlert" class="monitoring-critical-notice" role="alert">
        <span>Alerta crítica en {{ criticalAlert.projectName }} · {{ criticalAlert.sectionName }}</span>
        <RouterLink :to="{ path: '/alerts', query: { alert: criticalAlert.id } }" @click="criticalAlert = null">Ver alerta</RouterLink>
        <button type="button" aria-label="Cerrar aviso" @click="criticalAlert = null">×</button>
      </div>
      <main class="monitoring-content"><slot /></main>
    </div>
  </div>
</template>
