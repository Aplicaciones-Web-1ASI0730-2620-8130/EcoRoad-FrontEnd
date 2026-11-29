import test from 'node:test'
import assert from 'node:assert/strict'
import {
  canAccessOperationalModules,
  resolveRegistrationPrefill,
  validateCompanyRegistration,
} from '../src/commercial/domain/commercial-model.js'

const validRegistration = {
  companyName: 'Consorcio Vial Sierra Central S.A.C.',
  ruc: '20601234567',
  companyType: 'construction',
  adminName: 'Carlos Mendoza',
  adminEmail: 'carlos@empresa.pe',
  planId: 'professional',
  acceptedTerms: true,
}

test('rejects an invalid RUC and missing consent', () => {
  const errors = validateCompanyRegistration({ ...validRegistration, ruc: '123', acceptedTerms: false })
  assert.equal(errors.ruc, 'El RUC debe tener 11 dígitos.')
  assert.equal(errors.acceptedTerms, 'Debes aceptar los términos.')
})

test('operational access requires an active unexpired subscription', () => {
  assert.equal(canAccessOperationalModules({ status: 'pending' }), false)
  assert.equal(canAccessOperationalModules({ status: 'active', expiresAt: '2999-01-01T00:00:00.000Z' }), true)
  assert.equal(canAccessOperationalModules({ status: 'active', expiresAt: '2000-01-01T00:00:00.000Z' }), false)
})

test('prefills company type and plan from the landing page link', () => {
  const prefill = resolveRegistrationPrefill({ segment: 'CONSTRUCTION', plan: 'enterprise' })
  assert.equal(prefill.companyType.toLowerCase(), 'construction')
  assert.equal(prefill.planId, 'enterprise')
})

test('ignores unknown or missing landing page parameters', () => {
  assert.deepEqual(resolveRegistrationPrefill({ segment: 'unknown', plan: 'gold' }), {})
  assert.deepEqual(resolveRegistrationPrefill({}), {})
  assert.deepEqual(resolveRegistrationPrefill(), {})
})

test('uses the first value when a landing parameter is repeated', () => {
  const prefill = resolveRegistrationPrefill({ plan: ['base', 'enterprise'] })
  assert.equal(prefill.planId, 'base')
})
