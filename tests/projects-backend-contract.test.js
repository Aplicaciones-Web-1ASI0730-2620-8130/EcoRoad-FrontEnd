import test from 'node:test'
import assert from 'node:assert/strict'
import { createProjectBackendRepository } from '../src/projects/infrastructure/project-backend-repository.js'

test('real project API sends company and converts PK values to kilometers', async () => {
  const calls = []
  const fetchImpl = async (url, options) => {
    calls.push({ url: String(url), ...options })
    return Response.json({
      id: 'project-1', companyId: 'company-1', name: 'Obra Vial', code: 'VIAL-01', status: 'registered',
      sections: [{ id: 'section-1', name: 'Tramo A', startKilometer: 0, endKilometer: 1.5,
        workFronts: [{ id: 'front-1', name: 'Movimiento de tierras', status: 'registered' }] }],
    }, { status: 201 })
  }
  const api = createProjectBackendRepository({ baseUrl: 'http://localhost:5080/api/', fetchImpl, getCompanyId: () => 'company-1', getToken: () => 'session-token' })
  const project = await api.registerProject({ name: 'Obra Vial', code: 'VIAL-01', sections: [
    { name: 'Tramo A', startPk: '00+000', endPk: '01+500', workFront: 'Movimiento de tierras' },
  ] })
  assert.equal(calls[0].url, 'http://localhost:5080/api/projects')
  assert.equal(calls[0].headers.Authorization, 'Bearer session-token')
  assert.deepEqual(JSON.parse(calls[0].body), {
    companyId: 'company-1', name: 'Obra Vial', code: 'VIAL-01', status: 'registered',
    sections: [{ name: 'Tramo A', startKilometer: 0, endKilometer: 1.5,
      workFronts: [{ name: 'Movimiento de tierras', status: 'registered' }] }],
  })
  assert.equal(project.sections[0].endPk, '01+500')
  assert.equal(project.sections[0].workFront, 'Movimiento de tierras')
})

test('real project API filters the listing to the selected company', async () => {
  const fetchImpl = async () => Response.json([
    { id: 'own', companyId: 'company-1', sections: [] },
    { id: 'other', companyId: 'company-2', sections: [] },
  ])
  const api = createProjectBackendRepository({ baseUrl: 'http://localhost:5080/api/', fetchImpl, getCompanyId: () => 'company-1', getToken: () => 'session-token' })
  assert.deepEqual((await api.listProjects()).map((project) => project.id), ['own'])
  await assert.rejects(() => api.getProject('other'), /no disponible/)
})

test('real project API adds a work front to the selected section', async () => {
  let captured
  const fetchImpl = async (url, options) => {
    captured = { url: String(url), ...options }
    return Response.json({ id: 'front-2', name: 'Pavimentación', status: 'registered' }, { status: 201 })
  }
  const api = createProjectBackendRepository({ baseUrl: 'http://localhost:5080/api/', fetchImpl, getCompanyId: () => 'company-1', getToken: () => 'session-token' })
  assert.equal((await api.addWorkFront('project-1', 'section-1', ' Pavimentación ')).id, 'front-2')
  assert.equal(captured.url, 'http://localhost:5080/api/projects/project-1/sections/section-1/fronts')
  assert.equal(captured.headers.Authorization, 'Bearer session-token')
  assert.deepEqual(JSON.parse(captured.body), { name: 'Pavimentación', status: 'registered' })
})

test('project client follows session changes and surfaces permission and company errors', async () => {
  let token = null
  const calls = []
  const fetchImpl = async (url, options) => {
    calls.push(options.headers.Authorization || null)
    if (!options.headers.Authorization) return Response.json({ message: 'Sesión requerida.' }, { status: 401 })
    if (options.method === 'POST' && token === 'viewer') return Response.json({ message: 'Permiso requerido.' }, { status: 403 })
    if (new URL(url).pathname.endsWith('/foreign')) return Response.json({ message: 'Proyecto no encontrado.' }, { status: 404 })
    return Response.json([{ id: 'own', companyId: 'company-1', sections: [] }, { id: 'foreign', companyId: 'company-2', sections: [] }])
  }
  const api = createProjectBackendRepository({ baseUrl: 'http://localhost:5080/api/', fetchImpl,
    getCompanyId: () => 'company-1', getToken: () => token })
  await assert.rejects(() => api.listProjects(), /Sesión requerida/)
  token = 'viewer'
  assert.deepEqual((await api.listProjects()).map((project) => project.id), ['own'])
  await assert.rejects(() => api.addWorkFront('own', 'section-1', 'Frente'), /Permiso requerido/)
  token = 'manager'
  await assert.rejects(() => api.getProject('foreign'), /Proyecto no encontrado/)
  assert.deepEqual(calls, [null, 'Bearer viewer', 'Bearer viewer', 'Bearer manager'])
})
