<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import Button from 'primevue/button'
import Message from 'primevue/message'
import Tag from 'primevue/tag'
import MonitoringShell from '../../../monitoring/presentation/components/monitoring-shell.vue'
import { currentUser } from '../../../iam/application/iam-session.js'
import { ALERT_STATUSES, RISK_LEVELS } from '../../domain/alert.js'
import { useAlerts } from '../../application/use-alerts.js'
import { useFakeApi } from '../../../shared/infrastructure/api-mode.js'
import '../alerting.css'

const route = useRoute()
const store = useAlerts()
const selectedId = ref(null)
const selected = computed(() => store.alerts.value.find((alert) => alert.id === selectedId.value) || null)
const linkedAlertUnavailable = computed(() => !useFakeApi && typeof route.query.alert === 'string' &&
  !store.alerts.value.some((alert) => alert.id === route.query.alert))
const acknowledgeBy = ref('Equipo EcoRoad')
const feedback = ref('')
const formattedDate = (date) => new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(date))

watch(store.visibleAlerts, (alerts) => {
  if (!alerts.some((alert) => alert.id === selectedId.value)) selectedId.value = alerts[0]?.id || null
})

async function acknowledgeSelected() {
  if (!selected.value) return
  if (!acknowledgeBy.value.trim()) { feedback.value = 'Indica el nombre de quien atiende la alerta.'; return }
  feedback.value = await store.acknowledge(selected.value.id, acknowledgeBy.value)
    ? (useFakeApi ? 'La atención se registró en la fake API.' : 'La atención se registró en el backend.') : ''
}

function focusAlertFromRoute() {
  const alertId = route.query.alert
  if (typeof alertId !== 'string' || !store.alerts.value.some((alert) => alert.id === alertId)) return
  store.filters.value.projectId = 'all'
  store.filters.value.risk = 'all'
  store.filters.value.status = 'all'
  store.filters.value.search = ''
  selectedId.value = alertId
}

watch(() => route.query.alert, focusAlertFromRoute)
onMounted(async () => {
  await store.loadAlerts()
  focusAlertFromRoute()
})
</script>

<template>
  <MonitoringShell>
    <div class="monitoring-heading">
      <div><span class="monitoring-eyebrow">EVALUACIÓN PREVENTIVA</span><h1>Alertas ambientales</h1><p>Lecturas que requieren observación o atención en los corredores viales.</p></div>
      <span class="alerting-total"><i class="pi pi-bell" aria-hidden="true"></i> {{ store.summary.value.byStatus.active || 0 }} alertas activas</span>
    </div>

    <Message v-if="useFakeApi" severity="info" :closable="false" class="monitoring-demo-note">Simulación con mediciones y umbrales de ejemplo. Los cambios se conservan hasta detener la fake API.</Message>
    <Message v-if="feedback" severity="success" :closable="false" class="monitoring-demo-note">{{ feedback }}</Message>
    <Message v-if="store.error.value" severity="error" :closable="false" class="monitoring-demo-note">{{ store.error.value }} <button type="button" class="alerting-retry" @click="store.loadAlerts()">Reintentar</button></Message>
    <Message v-else-if="linkedAlertUnavailable && !store.loading.value" severity="warn" :closable="false" class="monitoring-demo-note">La alerta solicitada no está en la bandeja actual. La API solo devuelve alertas activas; puede haber sido atendida o no estar disponible para este proyecto.</Message>

    <section class="alerting-filters" aria-label="Filtros de alertas">
      <label>Proyecto<select v-model="store.filters.value.projectId"><option value="all">Todos los proyectos</option><option v-for="project in store.projects.value" :key="project.id" :value="project.id">{{ project.name }}</option></select></label>
      <label>Riesgo<select v-model="store.filters.value.risk"><option value="all">Todos los niveles</option><option value="critical">Crítica</option><option value="observation">En observación</option></select></label>
      <label>Estado<select v-model="store.filters.value.status"><option value="all">Todos los estados</option><option value="active">Activa</option><option v-if="useFakeApi" value="acknowledged">Atendida</option></select></label>
      <label>Buscar<input v-model="store.filters.value.search" type="search" placeholder="Código o indicador" /></label>
    </section>

    <div class="alerting-layout">
      <section class="alerting-list" aria-label="Listado de alertas">
        <div class="alerting-list-heading"><h2>Registro de alertas</h2><span>{{ store.visibleAlerts.value.length }} resultados</span></div>
        <div v-if="store.loading.value && !store.alerts.value.length" class="alerting-empty"><h3>Cargando alertas...</h3><p>Consultando la API.</p></div>
        <div v-else-if="!store.visibleAlerts.value.length && !store.error.value" class="alerting-empty"><i class="pi pi-check-circle" aria-hidden="true"></i><h3>Sin alertas para estos filtros</h3><p>{{ useFakeApi ? 'Cambia los filtros para consultar otros registros.' : 'La API solo muestra alertas activas. Cambia los filtros para consultar otros registros disponibles.' }}</p></div>
        <button v-for="alert in store.visibleAlerts.value" :key="alert.id" type="button" class="alerting-card" :class="[`alerting-card--${alert.risk}`, { 'is-selected': selectedId === alert.id }]" :aria-pressed="selectedId === alert.id" @click="selectedId = alert.id; feedback = ''">
          <span class="alerting-card-top"><strong>{{ alert.id }}</strong><Tag :severity="RISK_LEVELS[alert.risk].severity" :value="RISK_LEVELS[alert.risk].label" /></span>
          <strong class="alerting-card-title">{{ alert.indicator }} · {{ alert.value }} {{ alert.unit }}</strong>
          <span class="alerting-card-project">{{ alert.projectName }}</span>
          <span class="alerting-card-section">{{ alert.sectionName }}</span>
          <span class="alerting-card-footer"><span>{{ ALERT_STATUSES[alert.status].label }}</span><time :datetime="alert.detectedAt">{{ formattedDate(alert.detectedAt) }}</time></span>
        </button>
      </section>

      <section class="alerting-detail" aria-label="Detalle de alerta">
        <template v-if="selected">
          <div class="alerting-detail-head"><div><span class="monitoring-eyebrow">PANEL TÉCNICO · {{ selected.id }}</span><h2>{{ selected.indicator }}</h2><p>{{ selected.projectName }} · {{ selected.sectionName }}</p></div><Tag :severity="RISK_LEVELS[selected.risk].severity" :value="RISK_LEVELS[selected.risk].label" /></div>
          <div class="alerting-measurement"><span>VALOR DETECTADO</span><strong>{{ selected.value }} <small>{{ selected.unit }}</small></strong><p>Límite de referencia: {{ selected.thresholdLabel }}</p></div>
          <dl class="alerting-facts"><div><dt>Estado</dt><dd>{{ ALERT_STATUSES[selected.status].label }}</dd></div><div><dt>Detección</dt><dd>{{ formattedDate(selected.detectedAt) }}</dd></div><div v-if="!useFakeApi"><dt>Frente de trabajo</dt><dd>{{ selected.workFrontName }}</dd></div><div v-if="!useFakeApi"><dt>Sensor</dt><dd>No registrado en esta alerta</dd></div><div v-if="useFakeApi"><dt>Origen</dt><dd>{{ selected.source === 'manual' ? 'Registro de campo' : 'Telemetría de ejemplo' }}</dd></div><div v-if="useFakeApi"><dt>Lectura</dt><dd>{{ selected.readingId }}</dd></div></dl>
          <div v-if="selected.recommendation" class="alerting-recommendation"><strong><i class="pi pi-exclamation-triangle" aria-hidden="true"></i> Acción sugerida</strong><p>{{ selected.recommendation }}</p></div>
          <RouterLink v-if="['manage_incidents', 'corrective_actions', 'field_evidence'].some(permission => currentUser?.permissions?.includes(permission))" class="alerting-incident-link" :to="{ path: '/incidents', query: { alert: selected.id } }">Ver o registrar incidente relacionado <i class="pi pi-arrow-right" aria-hidden="true"></i></RouterLink>
          <template v-if="selected.status === 'active'"><label class="alerting-ack-label">Atendida por<input v-model="acknowledgeBy" type="text" maxlength="80" /></label><Button label="Registrar atención" icon="pi pi-check" class="alerting-ack-button" :loading="store.loading.value" @click="acknowledgeSelected" /></template>
          <div v-else class="alerting-ack-record"><i class="pi pi-check-circle" aria-hidden="true"></i><div><strong>Atención registrada</strong><span>{{ selected.acknowledgedBy }} · {{ formattedDate(selected.acknowledgedAt) }}</span></div></div>
        </template>
        <div v-else-if="!store.error.value" class="alerting-empty"><h3>Selecciona una alerta</h3><p>El detalle aparecerá aquí.</p></div>
      </section>
    </div>
  </MonitoringShell>
</template>
