import {useState, type FormEvent} from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Mail,
  MapPin,
  Phone,
  RotateCcw,
} from 'lucide-react';
import {BrandLogo} from './BrandLogo';
import {
  COMMERCIAL_SERVICES,
  TEAM_SIZES,
  type ApiErrorResponse,
  type SubmissionCreateResponse,
  type SubmissionRecord,
  type TeamSize,
} from '../types/contact';

interface CommercialContactFormProps {
  onSubmitted: (record: SubmissionRecord) => void;
}

interface CommercialFormState {
  full_name: string;
  email: string;
  phone: string;
  company: string;
  service: string;
  team_size: TeamSize;
  message: string;
  privacy_accepted: boolean;
  website: string; // honeypot
}

const INITIAL_STATE: CommercialFormState = {
  full_name: '',
  email: '',
  phone: '',
  company: '',
  service: COMMERCIAL_SERVICES[0],
  team_size: '11–50',
  message: '',
  privacy_accepted: false,
  website: '',
};

const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const PHONE_REGEX = /^[0-9+\-\s().]{7,30}$/;

export function CommercialContactForm({onSubmitted}: CommercialContactFormProps) {
  const [form, setForm] = useState<CommercialFormState>(INITIAL_STATE);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<SubmissionRecord | null>(null);

  function validateClient(): Record<string, string> {
    const errors: Record<string, string> = {};
    if (form.full_name.trim().length < 2) {
      errors.full_name = 'Ingresa tu nombre completo (mínimo 2 caracteres).';
    }
    if (!EMAIL_REGEX.test(form.email.trim())) {
      errors.email = 'Ingresa un correo corporativo válido.';
    }
    if (!PHONE_REGEX.test(form.phone.trim())) {
      errors.phone = 'Ingresa un teléfono válido (ej. +52 55 1234 5678).';
    }
    if (form.company.trim().length < 2) {
      errors.company = 'Indica el nombre de tu empresa u organización.';
    }
    if (form.message.trim().length < 10) {
      errors.message = 'Describe brevemente tu proyecto (mínimo 10 caracteres).';
    }
    if (!form.privacy_accepted) {
      errors.privacy_accepted = 'Debes aceptar el aviso de privacidad para enviar la solicitud.';
    }
    return errors;
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    const clientErrors = validateClient();
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const response = await fetch('/api/contact/commercial', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(form),
      });

      const data = (await response.json()) as SubmissionCreateResponse & ApiErrorResponse;
      if (!response.ok) {
        if (data.field_errors) {
          setFieldErrors(data.field_errors);
        }
        setFormError(data.error || 'No se pudo procesar tu solicitud.');
        return;
      }

      setConfirmed(data.submission);
      onSubmitted(data.submission);
    } catch {
      setFormError('No pudimos conectar con el servidor de Python. Intenta nuevamente.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setForm(INITIAL_STATE);
    setFieldErrors({});
    setFormError(null);
    setConfirmed(null);
  }

  function updateField<K extends keyof CommercialFormState>(key: K, value: CommercialFormState[K]) {
    setForm((prev) => ({...prev, [key]: value}));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = {...prev};
        delete next[key];
        return next;
      });
    }
  }

  return (
    <section id="formulario-comercial" className="scroll-mt-24">
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-[#0AA35F]">01. Formulario Comercial</p>
          <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#102845] [text-wrap:balance]">
            Solicitud de propuesta y cotización
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>Diseño dividido corporativo</span>
          <span aria-hidden="true">·</span>
          <span>POST /api/contact/commercial</span>
          <span aria-hidden="true">·</span>
          <span>Respuesta en menos de 4 h hábiles</span>
        </div>
      </div>

      {/* Main Split Container — single elevation level, clean hairline border */}
      <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch rounded-2xl overflow-hidden border border-slate-200 bg-white">
        {/* Left Brand Panel (ISAPPRO Deep Navy) */}
        <aside className="lg:col-span-5 bg-[#102845] text-white p-7 sm:p-10 flex flex-col justify-between relative">
          {/* Subtle top perimeter gradient echoing the ISAPPRO logo emerald-to-amber ring */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#0AA35F] via-[#0AA35F] to-[#F4A51C]"
          />

          <div>
            <div className="flex items-center gap-4">
              <BrandLogo size="lg" />
              <div>
                <p className="font-display text-xl font-extrabold tracking-tight text-white">
                  ISAPPRO
                </p>
                <p className="text-sm text-slate-300 mt-0.5">
                  Aprobaciones, cumplimiento y gestión corporativa
                </p>
              </div>
            </div>

            <p className="mt-8 text-[15px] leading-relaxed text-slate-200 tracking-[0.005em]">
              Cuéntanos el alcance de tu proyecto o proceso de validación. Un especialista comercial
              revisará tu solicitud y coordinará una propuesta formal adaptada a tu organización.
            </p>

            <ol className="mt-8 space-y-5 border-t border-white/10 pt-7">
              <li className="flex gap-3.5">
                <span className="font-mono text-xs font-medium text-[#0AA35F] pt-0.5 tabular-nums">
                  01.
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">Diagnóstico inicial sin costo</p>
                  <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                    Evaluamos requisitos normativos, tiempos objetivo y flujos actuales.
                  </p>
                </div>
              </li>
              <li className="flex gap-3.5">
                <span className="font-mono text-xs font-medium text-[#0AA35F] pt-0.5 tabular-nums">
                  02.
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">Propuesta técnica y comercial</p>
                  <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                    Entregables claros, cronograma realista e inversión detallada.
                  </p>
                </div>
              </li>
              <li className="flex gap-3.5">
                <span className="font-mono text-xs font-medium text-[#F4A51C] pt-0.5 tabular-nums">
                  03.
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">Acompañamiento verificado</p>
                  <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                    Seguimiento continuo desde la aprobación hasta la puesta en marcha.
                  </p>
                </div>
              </li>
            </ol>
          </div>

          <div className="mt-10 pt-6 border-t border-white/10 space-y-3 text-sm text-slate-200">
            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 text-[#0AA35F] shrink-0" aria-hidden="true" />
              <span>comercial@isappro.com</span>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="h-4 w-4 text-[#0AA35F] shrink-0" aria-hidden="true" />
              <span className="tabular-nums">+52 55 4162 8900</span>
            </div>
            <div className="flex items-center gap-3">
              <Clock className="h-4 w-4 text-[#F4A51C] shrink-0" aria-hidden="true" />
              <span>Lunes a viernes · 09:00 a 18:00 h</span>
            </div>
            <div className="flex items-center gap-3">
              <MapPin className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
              <span>Atención empresarial en México y Latinoamérica</span>
            </div>
          </div>
        </aside>

        {/* Right Form Panel (Crisp White) */}
        <div className="lg:col-span-7 p-7 sm:p-10 flex flex-col justify-center">
          {confirmed ? (
            <div className="py-6">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#0AA35F]/10 text-[#0AA35F]">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="mt-5 text-2xl font-bold tracking-tight text-[#102845]">
                Solicitud comercial registrada
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed max-w-lg">
                Tu consulta fue validada y guardada por el backend de Python. Nuestro equipo
                comercial te responderá en{' '}
                <strong className="font-semibold text-[#102845]">{confirmed.sla_estimate}</strong>.
              </p>

              <dl className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-[#F7F9FB] p-5 text-sm">
                <div>
                  <dt className="text-xs text-slate-500">Folio de referencia</dt>
                  <dd className="mt-1 font-mono font-medium text-[#102845] tabular-nums">
                    {confirmed.reference}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Empresa</dt>
                  <dd className="mt-1 font-medium text-[#102845]">{confirmed.company}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Servicio seleccionado</dt>
                  <dd className="mt-1 font-medium text-[#102845]">{confirmed.service}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Correo de seguimiento</dt>
                  <dd className="mt-1 font-medium text-[#102845] break-all">{confirmed.email}</dd>
                </div>
              </dl>

              <div className="mt-7">
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-[#102845] hover:bg-slate-50 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0AA35F] whitespace-nowrap"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Enviar otra solicitud
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              {/* Honeypot anti-spam field */}
              <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                value={form.website}
                onChange={(e) => updateField('website', e.target.value)}
                className="sr-only"
                aria-hidden="true"
              />

              {formError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="com-full-name"
                    className="block text-sm font-medium text-[#102845]"
                  >
                    Nombre completo <span className="text-[#0AA35F]">*</span>
                  </label>
                  <input
                    id="com-full-name"
                    type="text"
                    required
                    autoComplete="name"
                    placeholder="Ej. Valeria Mendoza"
                    value={form.full_name}
                    onChange={(e) => updateField('full_name', e.target.value)}
                    aria-invalid={Boolean(fieldErrors.full_name)}
                    className={`mt-1.5 w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#102845] placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0AA35F]/25 ${
                      fieldErrors.full_name
                        ? 'border-red-400 focus:border-red-500'
                        : 'border-slate-300 focus:border-[#0AA35F]'
                    }`}
                  />
                  {fieldErrors.full_name && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-red-700">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {fieldErrors.full_name}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="com-email" className="block text-sm font-medium text-[#102845]">
                    Correo corporativo <span className="text-[#0AA35F]">*</span>
                  </label>
                  <input
                    id="com-email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="nombre@empresa.com"
                    value={form.email}
                    onChange={(e) => updateField('email', e.target.value)}
                    aria-invalid={Boolean(fieldErrors.email)}
                    className={`mt-1.5 w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#102845] placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0AA35F]/25 ${
                      fieldErrors.email
                        ? 'border-red-400 focus:border-red-500'
                        : 'border-slate-300 focus:border-[#0AA35F]'
                    }`}
                  />
                  {fieldErrors.email && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-red-700">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {fieldErrors.email}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="com-phone" className="block text-sm font-medium text-[#102845]">
                    Teléfono <span className="text-[#0AA35F]">*</span>
                  </label>
                  <input
                    id="com-phone"
                    type="tel"
                    required
                    autoComplete="tel"
                    placeholder="+52 55 1234 5678"
                    value={form.phone}
                    onChange={(e) => updateField('phone', e.target.value)}
                    aria-invalid={Boolean(fieldErrors.phone)}
                    className={`mt-1.5 w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#102845] placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0AA35F]/25 ${
                      fieldErrors.phone
                        ? 'border-red-400 focus:border-red-500'
                        : 'border-slate-300 focus:border-[#0AA35F]'
                    }`}
                  />
                  {fieldErrors.phone && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-red-700">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {fieldErrors.phone}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="com-company" className="block text-sm font-medium text-[#102845]">
                    Empresa u organización <span className="text-[#0AA35F]">*</span>
                  </label>
                  <input
                    id="com-company"
                    type="text"
                    required
                    autoComplete="organization"
                    placeholder="Nombre de tu compañía"
                    value={form.company}
                    onChange={(e) => updateField('company', e.target.value)}
                    aria-invalid={Boolean(fieldErrors.company)}
                    className={`mt-1.5 w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#102845] placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0AA35F]/25 ${
                      fieldErrors.company
                        ? 'border-red-400 focus:border-red-500'
                        : 'border-slate-300 focus:border-[#0AA35F]'
                    }`}
                  />
                  {fieldErrors.company && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-red-700">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {fieldErrors.company}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="com-service" className="block text-sm font-medium text-[#102845]">
                    Servicio de interés <span className="text-[#0AA35F]">*</span>
                  </label>
                  <select
                    id="com-service"
                    value={form.service}
                    onChange={(e) => updateField('service', e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#102845] transition-colors focus:border-[#0AA35F] focus:outline-none focus:ring-2 focus:ring-[#0AA35F]/25"
                  >
                    {COMMERCIAL_SERVICES.map((svc) => (
                      <option key={svc} value={svc}>
                        {svc}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="block text-sm font-medium text-[#102845]">
                    Tamaño de equipo <span className="text-[#0AA35F]">*</span>
                  </span>
                  <div
                    role="group"
                    aria-label="Tamaño de equipo"
                    className="mt-1.5 grid grid-cols-4 gap-1 rounded-lg bg-slate-100 p-1"
                  >
                    {TEAM_SIZES.map((size) => {
                      const active = form.team_size === size;
                      return (
                        <button
                          key={size}
                          type="button"
                          onClick={() => updateField('team_size', size)}
                          className={`rounded-md py-2 text-xs font-medium tabular-nums transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0AA35F] ${
                            active
                              ? 'bg-[#102845] text-white'
                              : 'text-slate-600 hover:text-[#102845]'
                          }`}
                        >
                          {size}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between">
                  <label htmlFor="com-message" className="block text-sm font-medium text-[#102845]">
                    Detalle del proyecto <span className="text-[#0AA35F]">*</span>
                  </label>
                  <span className="text-xs text-slate-400 tabular-nums">
                    {form.message.length} / 2000
                  </span>
                </div>
                <textarea
                  id="com-message"
                  rows={4}
                  required
                  maxLength={2000}
                  placeholder="Indica objetivos, fechas estimadas o requerimientos de cumplimiento..."
                  value={form.message}
                  onChange={(e) => updateField('message', e.target.value)}
                  aria-invalid={Boolean(fieldErrors.message)}
                  className={`mt-1.5 w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#102845] placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0AA35F]/25 resize-y ${
                    fieldErrors.message
                      ? 'border-red-400 focus:border-red-500'
                      : 'border-slate-300 focus:border-[#0AA35F]'
                  }`}
                />
                {fieldErrors.message && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-red-700">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {fieldErrors.message}
                  </p>
                )}
              </div>

              <div>
                <label className="flex items-start gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={form.privacy_accepted}
                    onChange={(e) => updateField('privacy_accepted', e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#0AA35F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0AA35F]"
                  />
                  <span className="text-xs leading-relaxed text-slate-600">
                    Autorizo a <strong className="font-semibold text-[#102845]">ISAPPRO</strong> a
                    procesar estos datos únicamente para dar seguimiento a mi solicitud comercial.
                  </span>
                </label>
                {fieldErrors.privacy_accepted && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-red-700">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {fieldErrors.privacy_accepted}
                  </p>
                )}
              </div>

              <div className="pt-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <p className="text-xs text-slate-500">
                  Los campos marcados con <span className="text-[#0AA35F] font-semibold">*</span>{' '}
                  son obligatorios.
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0AA35F] px-6 py-3 text-sm font-semibold text-white hover:bg-[#08884E] disabled:opacity-60 disabled:cursor-not-allowed transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#102845] whitespace-nowrap shrink-0"
                >
                  {submitting ? 'Enviando a Python...' : 'Enviar solicitud comercial'}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
