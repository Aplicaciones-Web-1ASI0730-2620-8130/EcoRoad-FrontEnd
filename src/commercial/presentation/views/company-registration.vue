<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Checkbox from 'primevue/checkbox'
import Message from 'primevue/message'
import CommercialHeader from '../components/commercial-header.vue'
import { COMPANY_TYPES, PLANS } from '../../domain/commercial-model.js'
import { useFakeApi } from '../../../shared/infrastructure/api-mode.js'
import { useCommercial } from '../../application/use-commercial.js'

const router = useRouter()
const route = useRoute()
const commercial = useCommercial()
const form = reactive({
  companyName: '',
  ruc: '',
  companyCode: '',
  companyType: useFakeApi ? 'construction' : 'Construction',
  adminName: '',
  professionalLicense: '',
  adminEmail: '',
  adminPassword: '',
  planId: 'professional',
  acceptedTerms: false,
})
const errors = ref({})

// The landing page sends ?segment= and ?plan= so each call-to-action opens a prefilled form.
const segmentType = COMPANY_TYPES.find((type) => type.value.toLowerCase() === String(route.query.segment || '').toLowerCase())
if (segmentType) form.companyType = segmentType.value
if (PLANS.some((plan) => plan.id === route.query.plan)) form.planId = route.query.plan

onMounted(() => commercial.refresh())

async function submit() {
  errors.value = await commercial.registerCompany(form)
  if (Object.keys(errors.value).length === 0) router.push({ name: 'commercial-subscription' })
}
</script>

<template>
  <CommercialHeader />
  <main class="registration-page">
    <div class="form-shell">
      <div class="eyebrow">EcoRoad · Gestión comercial</div>
      <h1>Registro de cuenta empresarial</h1>
      <p class="page-intro">Habilita el monitoreo ambiental y la auditoría de tus proyectos de construcción o mantenimiento vial.</p>

      <Message v-if="commercial.company.value" severity="info" :closable="false" class="notice">
        {{ commercial.needsAdminRegistration.value ? 'La empresa se creó, pero falta completar el registro del administrador. Corrige el formulario y reintenta.' : 'Ya hay una empresa seleccionada.' }}
        <RouterLink to="/commercial/subscription">Ver suscripción</RouterLink>
      </Message>
      <Message severity="warn" :closable="false" class="notice">
        El registro crea una cuenta en el backend. La activación de la suscripción no procesa pagos reales.
      </Message>

      <form class="registration-form" novalidate @submit.prevent="submit">
        <section class="form-section">
          <h2><span>1</span> Selecciona tu plan</h2>
          <div class="plan-list" role="radiogroup" aria-label="Plan de suscripción">
            <button
              v-for="plan in PLANS"
              :key="plan.id"
              type="button"
              class="plan-option"
              :class="{ selected: form.planId === plan.id }"
              role="radio"
              :aria-checked="form.planId === plan.id"
              @click="form.planId = plan.id"
            >
              <strong>{{ plan.label }}</strong>
              <small>{{ plan.description }}</small>
            </button>
          </div>
          <small v-if="errors.planId" class="field-error">{{ errors.planId }}</small>
        </section>

        <section class="form-section">
          <h2><span>2</span> Datos de la empresa</h2>
          <div class="form-grid company-grid">
            <div class="field">
              <label for="company-name">Razón social <b>*</b></label>
              <InputText id="company-name" v-model="form.companyName" placeholder="Ej. Consorcio Vial Sierra Central S.A.C." :invalid="!!errors.companyName" autocomplete="organization" />
              <small v-if="errors.companyName" class="field-error">{{ errors.companyName }}</small>
            </div>
            <div class="field">
              <label for="ruc">{{ useFakeApi ? 'RUC (11 dígitos)' : 'Código de empresa (3 caracteres)' }} <b>*</b></label>
              <InputText v-if="useFakeApi" id="ruc" v-model="form.ruc" placeholder="20601234567" :invalid="!!errors.ruc" inputmode="numeric" maxlength="11" />
              <InputText v-else id="ruc" v-model.trim="form.companyCode" placeholder="E01" :invalid="!!errors.companyCode" maxlength="3" />
              <small v-if="errors.ruc || errors.companyCode" class="field-error">{{ errors.ruc || errors.companyCode }}</small>
            </div>
          </div>
          <div class="field">
            <span class="field-label">Tipo de empresa <b>*</b></span>
            <div class="company-types" role="radiogroup" aria-label="Tipo de empresa">
              <button
                v-for="type in COMPANY_TYPES"
                :key="type.value"
                type="button"
                class="type-option"
                :class="{ selected: form.companyType === type.value }"
                role="radio"
                :aria-checked="form.companyType === type.value"
                @click="form.companyType = type.value"
              >
                <i :class="type.icon" aria-hidden="true"></i>
                <strong>{{ type.label }}</strong>
                <small>{{ type.detail }}</small>
              </button>
            </div>
            <small v-if="errors.companyType" class="field-error">{{ errors.companyType }}</small>
          </div>
        </section>

        <section class="form-section">
          <h2><span>3</span> Contacto administrador</h2>
          <div class="form-grid">
            <div class="field">
              <label for="admin-name">Nombre completo <b>*</b></label>
              <InputText id="admin-name" v-model="form.adminName" placeholder="Ej. Ing. Carlos Mendoza Ruiz" :invalid="!!errors.adminName" autocomplete="name" />
              <small v-if="errors.adminName" class="field-error">{{ errors.adminName }}</small>
            </div>
            <div class="field">
              <label for="license">Colegiatura profesional <em>Opcional</em></label>
              <InputText id="license" v-model="form.professionalLicense" placeholder="CIP #84920" />
            </div>
            <div class="field">
              <label for="admin-email">Correo institucional <b>*</b></label>
              <InputText id="admin-email" v-model="form.adminEmail" type="email" placeholder="c.mendoza@empresa.pe" :invalid="!!errors.adminEmail" autocomplete="email" />
              <small v-if="errors.adminEmail" class="field-error">{{ errors.adminEmail }}</small>
            </div>
            <div v-if="!useFakeApi" class="field">
              <label for="admin-password">Contraseña del administrador <b>*</b></label>
              <InputText id="admin-password" v-model="form.adminPassword" type="password" autocomplete="new-password" :invalid="!!errors.adminPassword" />
              <small v-if="errors.adminPassword" class="field-error">{{ errors.adminPassword }}</small>
            </div>
          </div>
        </section>

        <div class="terms-box">
          <Checkbox v-model="form.acceptedTerms" input-id="terms" binary />
          <label for="terms">Acepto los términos del servicio de monitoreo ambiental y gestión de telemetría de EcoRoad.</label>
        </div>
        <small v-if="errors.acceptedTerms" class="field-error terms-error">{{ errors.acceptedTerms }}</small>
        <Message v-if="errors.form" severity="error" :closable="false" class="notice">{{ errors.form }}</Message>

        <div class="form-actions">
          <span>Se creará el usuario administrador para que pueda iniciar sesión.</span>
          <Button type="submit" label="Crear cuenta empresarial" icon="pi pi-arrow-right" icon-pos="right" :loading="commercial.loading.value" :disabled="!!commercial.company.value && !commercial.needsAdminRegistration.value" />
        </div>
      </form>
    </div>
  </main>
</template>
