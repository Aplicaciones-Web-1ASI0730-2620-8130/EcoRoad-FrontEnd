// Loads identifiable demo data into the EcoRoad backend through its public REST API.
// Order per project: project -> sections -> work fronts -> points -> sensors (assign, calibrate,
// activate) -> measurements -> alerts -> incident (responsible, action, progress, comment,
// evidence) -> compliance report PDF. Projects whose code already exists are skipped.
//
// Usage (Node 18+):
//   ECOROAD_EMAIL=c.mendoza@empresa.pe ECOROAD_PASSWORD='EcoRoadDemo123!' node scripts/seed-demo-data.mjs
// Optional: ECOROAD_API_URL (defaults to the Railway backend), ECOROAD_OUT (folder for the PDFs).

import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const api = (process.env.ECOROAD_API_URL || 'https://ecoroad-back-end-production-64e7b87a.up.railway.app').replace(
  /\/$/,
  ''
)
const email = process.env.ECOROAD_EMAIL
const password = process.env.ECOROAD_PASSWORD
const outDir = process.env.ECOROAD_OUT || 'demo-reports'
if (!email || !password) {
  console.error('Set ECOROAD_EMAIL and ECOROAD_PASSWORD.')
  process.exit(1)
}

let token = null
async function call(path, { method = 'GET', body, form, raw = false, okStatuses = [] } = {}) {
  const headers = { Accept: raw ? 'application/pdf' : 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  if (body) headers['Content-Type'] = 'application/json'
  const response = await fetch(`${api}/api/${path}`, {
    method,
    headers,
    body: form ?? (body ? JSON.stringify(body) : undefined),
  })
  if (!response.ok && !okStatuses.includes(response.status)) {
    const text = await response.text().catch(() => '')
    throw new Error(`${method} /api/${path} -> HTTP ${response.status} ${text.slice(0, 300)}`)
  }
  if (raw) return Buffer.from(await response.arrayBuffer())
  const text = await response.text()
  return text ? JSON.parse(text) : null
}

const daysAgo = (days, hour = 10) => {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() - days)
  date.setUTCHours(hour + 5, 0, 0, 0) // Lima is UTC-5
  return date.toISOString()
}
const isoDate = (value) => value.slice(0, 10)
const step = (text) => console.log(`  - ${text}`)

// A minimal valid one-page PDF used as field evidence (the API accepts PNG, JPEG or PDF up to 2 MB).
function evidencePdf(title) {
  const content = `BT /F1 14 Tf 60 760 Td (${title}) Tj 0 -24 Td (EcoRoad - evidencia de campo de DEMOSTRACION) Tj ET`
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  let pdf = '%PDF-1.4\n'
  const offsets = []
  objects.forEach((object, index) => {
    offsets.push(pdf.length)
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`
  })
  const xref = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(pdf, 'latin1')
}

// Identifiable demo data: every name starts with "DEMO".
const demoProjects = [
  {
    code: 'DEMO-CLN-01',
    name: 'DEMO Carretera Cañete - Lunahuaná',
    status: 'registered',
    closeIncident: true,
    sections: [
      {
        name: 'DEMO Tramo 1 Imperial - Socsi',
        start: 0,
        end: 12.5,
        fronts: ['DEMO Movimiento de tierras', 'DEMO Pavimentación'],
      },
      { name: 'DEMO Tramo 2 Socsi - Lunahuaná', start: 12.5, end: 28, fronts: ['DEMO Obras de arte'] },
    ],
    points: [
      { section: 0, name: 'DEMO Punto aire Imperial', pk: 'PK 03+200', lat: -13.0589, lng: -76.3528, sensor: 'Pm10' },
      { section: 0, name: 'DEMO Punto ruido Socsi', pk: 'PK 08+500', lat: -13.0322, lng: -76.2969, sensor: 'Noise' },
    ],
    readings: { AirQuality: [62, 88, 118, 171], NoiseLevel: [61, 66, 72, 79] },
    alert: { front: [0, 0], parameter: 'PM10', unit: 'µg/m³', limit: 150, excess: 50, value: 212 },
  },
  {
    code: 'DEMO-CHL-02',
    name: 'DEMO Mantenimiento Evitamiento Chilca',
    status: 'registered',
    closeIncident: false,
    sections: [{ name: 'DEMO Tramo único Chilca', start: 0, end: 9.8, fronts: ['DEMO Bacheo y sello asfáltico'] }],
    points: [
      {
        section: 0,
        name: 'DEMO Punto ruido Chilca centro',
        pk: 'PK 04+100',
        lat: -12.5208,
        lng: -76.7375,
        sensor: 'Noise',
      },
    ],
    readings: { NoiseLevel: [64, 70, 77, 83] },
    alert: { front: [0, 0], parameter: 'LAeq', unit: 'dB(A)', limit: 75, excess: 10, value: 81 },
  },
  {
    code: 'DEMO-MAL-03',
    name: 'DEMO Rehabilitación accesos Puente Mala',
    status: 'registered',
    closeIncident: false,
    sections: [
      { name: 'DEMO Acceso norte', start: 0, end: 1.2, fronts: ['DEMO Encauzamiento'] },
      { name: 'DEMO Acceso sur', start: 1.2, end: 2.6, fronts: [] },
    ],
    points: [
      { section: 0, name: 'DEMO Punto agua río Mala', pk: 'PK 00+650', lat: -12.6583, lng: -76.6311, sensor: 'Water' },
    ],
    readings: { WaterQuality: [7.1, 7.4, 8.9, 9.3] },
    alert: { front: [0, 0], parameter: 'pH', unit: 'pH', limit: 8.5, excess: 0.5, value: 9.3 },
  },
]

const sensorParameter = { Pm10: 'AirQuality', Noise: 'NoiseLevel', Water: 'WaterQuality', Vibration: 'Vibration' }
const defaultLimits = {
  AirQuality: { kind: 'Maximum', warningThreshold: 100, criticalThreshold: 150 },
  NoiseLevel: { kind: 'Maximum', warningThreshold: 70, criticalThreshold: 80 },
  WaterQuality: { kind: 'Range', minimum: 6, optimalMinimum: 6.5, optimalMaximum: 8.5, maximum: 9 },
}

async function ensureThresholdProfiles(parameterTypes) {
  const profiles = await call('monitoring/threshold-profiles')
  for (const parameterType of parameterTypes) {
    if (profiles.some((profile) => profile.parameterType === parameterType)) continue
    await call('monitoring/threshold-profiles', {
      method: 'POST',
      body: { name: `DEMO perfil ${parameterType}`, parameterType, limits: defaultLimits[parameterType] },
    })
    step(`perfil de umbral creado para ${parameterType}`)
  }
}

async function seedProject(spec, user) {
  console.log(`\n${spec.code} ${spec.name}`)
  // 1. Project with its sections and work fronts (2 and 3 in the recommended order).
  const project = await call('projects', {
    method: 'POST',
    body: {
      companyId: user.companyId,
      name: spec.name,
      code: spec.code,
      status: spec.status,
      sections: spec.sections.map((section) => ({
        name: section.name,
        startKilometer: section.start,
        endKilometer: section.end,
        workFronts: section.fronts.map((name) => ({ name, status: 'registered' })),
      })),
    },
  })
  const sections = project.sections
  step(`proyecto ${project.id} con ${sections.length} tramos`)

  // 4. Monitoring points, then sensors assigned, calibrated and activated.
  const sensors = []
  for (const [index, point] of spec.points.entries()) {
    const section = sections[point.section]
    const saved = await call('assets/points', {
      method: 'POST',
      body: {
        projectId: project.id,
        sectionId: section.id,
        name: point.name,
        kilometerPost: point.pk,
        latitude: point.lat,
        longitude: point.lng,
      },
    })
    const sensor = await call('assets/sensors', {
      method: 'POST',
      body: {
        name: `DEMO sensor ${point.sensor} ${index + 1}`,
        serialNumber: `DEMO-${spec.code.slice(5, 8)}-${point.sensor.toUpperCase()}-${index + 1}`,
        type: point.sensor,
        model: 'DEMO-IoT-v1',
      },
    })
    await call(`assets/sensors/${sensor.id}/assignment`, { method: 'POST', body: { monitoringPointId: saved.id } })
    const validUntil = new Date(Date.now() + 180 * 864e5).toISOString()
    await call(`assets/sensors/${sensor.id}/calibration`, { method: 'POST', body: { validUntil } })
    await call(`assets/sensors/${sensor.id}/activation`, { method: 'POST' })
    sensors.push({ ...sensor, monitoringPointId: saved.id, sectionId: section.id })
    step(`punto ${point.pk} y sensor ${sensor.code ?? sensor.id} activo`)
  }

  // 5. Measurements: telemetry from each active sensor plus manual readings.
  const sectionId = sections[0].id
  let count = 0
  for (const [parameterType, values] of Object.entries(spec.readings)) {
    const sensor = sensors.find((item) => sensorParameter[item.type] === parameterType)
    for (const [i, value] of values.entries()) {
      const recordedAt = daysAgo(values.length - i, 9 + i)
      if (sensor && i % 2 === 0) {
        await call('monitoring/measurements/telemetry', {
          method: 'POST',
          body: {
            projectId: project.id,
            sectionId: sensor.sectionId,
            monitoringPointId: sensor.monitoringPointId,
            sensorId: sensor.id,
            parameterType,
            value,
            recordedAt,
          },
        })
      } else {
        await call('monitoring/measurements/manual', {
          method: 'POST',
          body: {
            projectId: project.id,
            sectionId,
            operatorId: user.id,
            parameterType,
            value,
            recordedAt,
            notes: 'DEMO lectura manual de prueba',
          },
        })
      }
      count += 1
    }
  }
  step(`${count} mediciones registradas`)

  // 6. Alert from a threshold deviation on a work front, then the incident and its remediation.
  const [sIndex, fIndex] = spec.alert.front
  const workFront = sections[sIndex].workFronts[fIndex]
  await call('alert-rules', {
    method: 'POST',
    okStatuses: [400, 409, 422],
    body: {
      parameter: spec.alert.parameter,
      unit: spec.alert.unit,
      timeBand: 'Daytime',
      limit: spec.alert.limit,
      criticalExcess: spec.alert.excess,
    },
  })
  const evaluation = await call('alerts/evaluations', {
    method: 'POST',
    body: {
      workFrontId: workFront.id,
      parameter: spec.alert.parameter,
      timeBand: 'Daytime',
      measuredValue: spec.alert.value,
    },
  })
  const alert = evaluation?.alert
  if (!alert) {
    step('la evaluación no generó alerta; se omite la incidencia')
    return { project }
  }
  step(`alerta ${alert.severity} ${alert.parameter} = ${alert.measuredValue} ${alert.unit}`)

  const incident = await call('incidents', {
    method: 'POST',
    body: {
      companyId: user.companyId,
      alertId: alert.id,
      projectId: project.id,
      sectionId: sections[sIndex].id,
      title: `DEMO Exceso de ${alert.parameter} en ${workFront.name}`,
      description: `DEMO: ${alert.parameter} medido ${alert.measuredValue} ${alert.unit} supera el límite ${alert.limitValue} ${alert.unit}.`,
      severity: alert.severity,
      openedBy: user.id,
    },
  })
  await call(`incidents/${incident.id}/assignment`, { method: 'POST', body: { userId: user.id, userName: user.name } })
  const withAction = await call(`incidents/${incident.id}/actions`, {
    method: 'POST',
    body: { description: 'DEMO Riego de vías y reducción de velocidad de volquetes', assignedBy: user.id },
  })
  const actionId = withAction?.id ?? (await call(`incidents/${incident.id}`)).correctiveActions.at(-1).id
  await call(`incidents/${incident.id}/actions/${actionId}/start`, { method: 'POST' })
  await call(`incidents/${incident.id}/actions/${actionId}/progress`, {
    method: 'PUT',
    body: { progressPercentage: 60 },
  })
  await call(`incidents/${incident.id}/comments`, {
    method: 'POST',
    body: { text: 'DEMO Se coordinó con el residente de obra; avance 60 %.' },
  })

  // 7. Field evidence as a PDF attachment, then verify it can be downloaded.
  const form = new FormData()
  form.append('notes', 'DEMO Registro fotográfico y acta de verificación')
  form.append('file', new Blob([evidencePdf(spec.code)], { type: 'application/pdf' }), `${spec.code}-evidencia.pdf`)
  const evidence = await call(`incidents/${incident.id}/evidence/upload`, { method: 'POST', form })
  const file = await call(`incidents/${incident.id}/evidence/${evidence.id}/file`, { raw: true })
  step(`incidencia ${incident.id} asignada, acción al 60 %, evidencia descargable (${file.length} bytes)`)

  if (spec.closeIncident) {
    await call(`incidents/${incident.id}/actions/${actionId}/execution`, { method: 'POST' })
    await call(`incidents/${incident.id}/resolution`, { method: 'POST' })
    await call(`incidents/${incident.id}/closure`, {
      method: 'POST',
      body: { closedBy: user.id, notes: 'DEMO Cierre formal tras verificar la medición.' },
    })
    step('incidencia atendida y cerrada')
  }
  return { project, incidentId: incident.id, alertId: alert.id, evidenceId: evidence.id }
}

// 8. Compliance report with the same sources the web app collects for the period.
async function generateReport({ project, incidentId, alertId, evidenceId }, user) {
  const from = isoDate(daysAgo(10))
  const to = isoDate(daysAgo(0))
  const measurementIds = []
  for (const parameterType of ['AirQuality', 'NoiseLevel', 'WaterQuality', 'Vibration']) {
    const history = await call(
      `monitoring/projects/${project.id}/history?parameterType=${parameterType}&from=${from}&to=${to}`
    )
    measurementIds.push(...history.map((item) => item.id))
  }
  const report = await call('compliance-reports', {
    method: 'POST',
    body: { scope: 'Project', subjectId: project.id, requestedBy: user.id },
  })
  await call(`compliance-reports/${report.id}/generation`, {
    method: 'POST',
    body: {
      monitoringRecordIds: measurementIds,
      alertIds: alertId ? [alertId] : [],
      incidentIds: incidentId ? [incidentId] : [],
      fieldEvidenceIds: evidenceId ? [evidenceId] : [],
      digitalSignature: `DEMO-${user.name}`,
    },
  })
  const pdf = await call(`compliance-reports/${report.id}/document`, { raw: true })
  await mkdir(outDir, { recursive: true })
  const path = join(outDir, `${project.code}-reporte.pdf`)
  await writeFile(path, pdf)
  step(`reporte ${report.id} (${measurementIds.length} mediciones) guardado en ${path}`)
}

const session = await call('iam/sessions', { method: 'POST', body: { email, password } })
token = session.token
const user = session.user
console.log(`Sesión: ${user.name} (${user.role}) empresa ${user.companyId}`)
if (!user.permissions.includes('ManageProjects'))
  console.warn('Aviso: el usuario no tiene ManageProjects; no podrá crear proyectos.')

await ensureThresholdProfiles(['AirQuality', 'NoiseLevel', 'WaterQuality'])
const existing = await call('projects')
for (const spec of demoProjects) {
  const found = existing.find((project) => project.code === spec.code)
  if (found) {
    console.log(`\n${spec.code} ya existe (${found.id}); se omite para evitar duplicados.`)
    continue
  }
  try {
    const result = await seedProject(spec, user)
    if (result.project) await generateReport({ ...result, project: { ...result.project, code: spec.code } }, user)
  } catch (error) {
    process.exitCode = 1
    console.error(`  ERROR ${error.message}`)
  }
}
console.log('\nListo. Revisa Proyectos, Monitoreo, Historial, Alertas, Incidencias y Reportes en la web.')
