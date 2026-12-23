import {useState, type FormEvent} from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Mail,
  PhoneCall,
  RotateCcw,
  Send,
  ShieldCheck,
} from 'lucide-react';
import {BrandLogo} from './BrandLogo';
import {
  SUPPORT_CATEGORIES,
  type ApiErrorResponse,
  type ContactPreference,
  type SubmissionCreateResponse,
  type SubmissionRecord,
  type SupportPriority,
} from '../types/contact';

interface SupportContactFormProps {
  onSubmitted: (record: SubmissionRecord) => void;
}

interface SupportFormState {
  full_name: string;
  email: string;
  client_code: string;
  category: string;
  priority: SupportPriority;
  subject: string;
  description: string;
  contact_preference: ContactPreference;
  phone: string;
  website: string; // honeypot
}

const INITIAL_STATE: SupportFormState = {
  full_name: '',
  email: '',
  client_code: '',
  category: SUPPORT_CATEGORIES[0],
  priority: 'normal',
  subject: '',
  description: '',
  contact_preference: 'email',
  phone: '',
  website: '',
};

const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const PHONE_REGEX = /^[0-9+\-\s().]{7,30}$/;
const CLIENT_CODE_REGEX = /^[A-Za-z0-9\-_]{0,40}$/;

const PRIORITY_OPTIONS: Array<{
  value: SupportPriority;
  label: string;
  sla: string;
}> = [
  {value: 'normal', label: 'Normal', sla: 'Menos de 24 h'},
  {value: 'alta', label: 'Alta', sla: 'Menos de 4 h'},
  {value: 'critica', label: 'Crítica', sla: 'Menos de 1 h'},
];

export function SupportContactForm({onSubmitted}: SupportContactFormProps) {
  const [form, setForm] = useState<SupportFormState>(INITIAL_STATE);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<SubmissionRecord | null>(null);

  function validateClient(): Record<string, string> {
    const errors: Record<string, string> = {};
    if (form.full_name.trim().length < 2) {
      errors.full_name = 'Ingresa tu nombre y apellido.';
    }
    if (!EMAIL_REGEX.test(form.email.trim())) {
      errors.email = 'Ingresa un correo electrónico válido.';
    }
    if (form.client_code.trim() && !CLIENT_CODE_REGEX.test(form.client_code.trim())) {
      errors.client_code = 'Usa solo letras, números y guiones (ej. CLI-2048).';
    }
    if (form.subject.trim().length < 4) {
      errors.subject = 'Escribe un asunto breve y descriptivo (mínimo 4 caracteres).';
    }
    if (form.description.trim().length < 15) {
      errors.description = 'Detalla tu consulta o incidencia (mínimo 15 caracteres).';
    }
    if (form.contact_preference === 'telefono' && !PHONE_REGEX.test(form.phone.trim())) {
      errors.phone = 'Ingresa un número telefónico válido para llamarte.';
    } else if (form.phone.trim() && !PHONE_REGEX.test(form.phone.trim())) {
      errors.phone = 'El formato del número telefónico no es válido.';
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
      const response = await fetch('/api/contact/support', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(form),
      });

      const data = (await response.json()) as SubmissionCreateResponse & ApiErrorResponse;
      if (!response.ok) {
        if (data.field_errors) {
          setFieldErrors(data.field_errors);
        }
        setFormError(data.error || 'No se pudo registrar el ticket de soporte.');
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

  function updateField<K extends keyof SupportFormState>(key: K, value: SupportFormState[K]) {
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
    <section id="formulario-soporte" className="scroll-mt-24">
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-[#0AA35F]">02. Formulario de Soporte</p>
          <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#102845] [text-wrap:balance]">
            Mesa de soporte y atención prioritaria
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>Diseño ejecutivo oscuro</span>
          <span aria-hidden="true">·</span>
          <span>POST /api/contact/support</span>
          <span aria-hidden="true">·</span>
          <span>Asignación automática de SLA</span>
        </div>
      </div>

      {/* Distinct Dark-Navy Executive Form Variant */}
      <div className="rounded-2xl bg-[#102845] text-white border border-[#1E3B5F] overflow-hidden">
        {/* Top bar inside dark executive card */}
        <div className="px-7 sm:px-10 py-6 border-b border-white/10 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <BrandLogo size="md" />
            <div>
              <h3 className="text-lg font-bold tracking-tight text-white">
                Centro de Atención ISAPPRO
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                Para clientes activos, seguimiento de expedientes y soporte técnico
              </p>
            </div>
          </div>

          {/* Interactive category segmented control */}
          <div
            role="tablist"
            aria-label="Tipo de solicitud de soporte"
            className="flex flex-wrap items-center gap-1 rounded-lg bg-[#0B1D33] p-1"
          >
            {SUPPORT_CATEGORIES.map((category) => {
              const active = form.category === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => updateField('category', category)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0AA35F] ${
                    active
                      ? 'bg-[#0AA35F] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-7 sm:p-10">
          {confirmed ? (
            <div className="max-w-2xl mx-auto py-4 text-center sm:text-left">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#0AA35F]/20 text-[#34D399]">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <h4 className="mt-4 text-2xl font-bold tracking-tight text-white">
                Ticket registrado con éxito
              </h4>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                Tu caso quedó asignado en el backend de Python bajo la categoría{' '}
                <strong className="font-semibold text-white">{confirmed.category}</strong>.
              </p>

              <dl className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-xl border border-white/10 bg-[#0B1D33] p-5 text-left text-sm">
                <div>
                  <dt className="text-xs text-slate-400">Número de ticket</dt>
                  <dd className="mt-1 font-mono font-medium text-[#34D399] tabular-nums">
                    {confirmed.reference}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400">Tiempo estimado (SLA)</dt>
                  <dd className="mt-1 font-medium text-[#F4A51C]">{confirmed.sla_estimate}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400">Canal de respuesta</dt>
                  <dd className="mt-1 font-medium text-white">
                    {confirmed.contact_preference === 'telefono'
                      ? `Llamada (${confirmed.phone})`
                      : confirmed.email}
                  </dd>
                </div>
              </dl>

              <div className="mt-7">
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/5 px-5 py-2.5 text-sm font-medium text-white hover:bg-white/10 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0AA35F] whitespace-nowrap"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Registrar otro ticket
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-6">
              {/* Honeypot */}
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
                  className="flex items-start gap-2.5 rounded-lg border border-red-400/40 bg-red-950/60 px-4 py-3 text-sm text-red-100"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-300" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Row 1: Identity & Optional Client Code */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="sup-name" className="block text-sm font-medium text-slate-100">
                    Nombre y apellido <span className="text-[#34D399]">*</span>
                  </label>
                  <input
                    id="sup-name"
                    type="text"
                    required
                    placeholder="Ej. Carlos Navarro"
                    value={form.full_name}
                    onChange={(e) => updateField('full_name', e.target.value)}
                    aria-invalid={Boolean(fieldErrors.full_name)}
                    className={`mt-1.5 w-full rounded-lg border bg-[#0B1D33] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0AA35F]/40 ${
                      fieldErrors.full_name
                        ? 'border-red-400'
                        : 'border-white/15 focus:border-[#0AA35F]'
                    }`}
                  />
                  {fieldErrors.full_name && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-red-300">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {fieldErrors.full_name}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="sup-email" className="block text-sm font-medium text-slate-100">
                    Correo electrónico <span className="text-[#34D399]">*</span>
                  </label>
                  <input
                    id="sup-email"
                    type="email"
                    required
                    placeholder="usuario@empresa.com"
                    value={form.email}
                    onChange={(e) => updateField('email', e.target.value)}
                    aria-invalid={Boolean(fieldErrors.email)}
                    className={`mt-1.5 w-full rounded-lg border bg-[#0B1D33] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0AA35F]/40 ${
                      fieldErrors.email
                        ? 'border-red-400'
                        : 'border-white/15 focus:border-[#0AA35F]'
                    }`}
                  />
                  {fieldErrors.email && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-red-300">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="sup-code" className="block text-sm font-medium text-slate-100">
                    Código de cliente{' '}
                    <span className="text-xs font-normal text-slate-400">(opcional)</span>
                  </label>
                  <input
                    id="sup-code"
                    type="text"
                    placeholder="CLI-2048"
                    value={form.client_code}
                    onChange={(e) => updateField('client_code', e.target.value)}
                    aria-invalid={Boolean(fieldErrors.client_code)}
                    className={`mt-1.5 w-full rounded-lg border bg-[#0B1D33] px-3.5 py-2.5 font-mono text-sm text-white placeholder:text-slate-500 uppercase transition-colors focus:outline-none focus:ring-2 focus:ring-[#0AA35F]/40 ${
                      fieldErrors.client_code
                        ? 'border-red-400'
                        : 'border-white/15 focus:border-[#0AA35F]'
                    }`}
                  />
                  {fieldErrors.client_code && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-red-300">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {fieldErrors.client_code}
                    </p>
                  )}
                </div>
              </div>

              {/* Row 2: Priority Selector & Preferred Contact Channel */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7">
                  <span className="block text-sm font-medium text-slate-100">
                    Nivel de prioridad <span className="text-[#34D399]">*</span>
                  </span>
                  <div
                    role="radiogroup"
                    aria-label="Nivel de prioridad"
                    className="mt-1.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                  >
                    {PRIORITY_OPTIONS.map((option) => {
                      const selected = form.priority === option.value;
                      const isCritical = option.value === 'critica';
                      return (
                        <button
                          key={option.value}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => updateField('priority', option.value)}
                          className={`flex items-center justify-between sm:flex-col sm:items-start gap-1 rounded-lg border px-3.5 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0AA35F] ${
                            selected
                              ? isCritical
                                ? 'border-[#F4A51C] bg-[#F4A51C]/15 text-white'
                                : 'border-[#0AA35F] bg-[#0AA35F]/15 text-white'
                              : 'border-white/15 bg-[#0B1D33] text-slate-300 hover:border-white/30'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                            {option.value === 'critica' ? (
                              <AlertTriangle className="h-3.5 w-3.5 text-[#F4A51C]" aria-hidden="true" />
                            ) : option.value === 'alta' ? (
                              <Clock className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
                            ) : (
                              <ShieldCheck className="h-3.5 w-3.5 text-slate-300" aria-hidden="true" />
                            )}
                            {option.label}
                          </span>
                          <span className="text-xs text-slate-300 tabular-nums">{option.sla}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-5">
                  <span className="block text-sm font-medium text-slate-100">
                    Preferencia de respuesta
                  </span>
                  <div className="mt-1.5 grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => updateField('contact_preference', 'email')}
                      className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-3 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0AA35F] ${
                        form.contact_preference === 'email'
                          ? 'border-[#0AA35F] bg-[#0AA35F]/15 text-white'
                          : 'border-white/15 bg-[#0B1D33] text-slate-300 hover:border-white/30'
                      }`}
                    >
                      <Mail className="h-4 w-4" aria-hidden="true" />
                      Correo
                    </button>
                    <button
                      type="button"
                      onClick={() => updateField('contact_preference', 'telefono')}
                      className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-3 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0AA35F] ${
                        form.contact_preference === 'telefono'
                          ? 'border-[#0AA35F] bg-[#0AA35F]/15 text-white'
                          : 'border-white/15 bg-[#0B1D33] text-slate-300 hover:border-white/30'
                      }`}
                    >
                      <PhoneCall className="h-4 w-4" aria-hidden="true" />
                      Llamada
                    </button>
                  </div>

                  {form.contact_preference === 'telefono' && (
                    <div className="mt-3">
                      <label htmlFor="sup-phone" className="sr-only">
                        Teléfono para llamada
                      </label>
                      <input
                        id="sup-phone"
                        type="tel"
                        required
                        placeholder="Teléfono de contacto (+52...)"
                        value={form.phone}
                        onChange={(e) => updateField('phone', e.target.value)}
                        aria-invalid={Boolean(fieldErrors.phone)}
                        className={`w-full rounded-lg border bg-[#0B1D33] px-3.5 py-2 text-sm text-white placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0AA35F]/40 ${
                          fieldErrors.phone
                            ? 'border-red-400'
                            : 'border-white/15 focus:border-[#0AA35F]'
                        }`}
                      />
                      {fieldErrors.phone && (
                        <p className="mt-1 flex items-center gap-1 text-xs text-red-300">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          {fieldErrors.phone}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Row 3: Subject & Description */}
              <div>
                <label htmlFor="sup-subject" className="block text-sm font-medium text-slate-100">
                  Asunto <span className="text-[#34D399]">*</span>
                </label>
                <input
                  id="sup-subject"
                  type="text"
                  required
                  maxLength={160}
                  placeholder="Ej. Actualización de estado en expediente #4812"
                  value={form.subject}
                  onChange={(e) => updateField('subject', e.target.value)}
                  aria-invalid={Boolean(fieldErrors.subject)}
                  className={`mt-1.5 w-full rounded-lg border bg-[#0B1D33] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0AA35F]/40 ${
                    fieldErrors.subject
                      ? 'border-red-400'
                      : 'border-white/15 focus:border-[#0AA35F]'
                  }`}
                />
                {fieldErrors.subject && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-red-300">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {fieldErrors.subject}
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-baseline justify-between">
                  <label htmlFor="sup-desc" className="block text-sm font-medium text-slate-100">
                    Descripción detallada <span className="text-[#34D399]">*</span>
                  </label>
                  <span className="text-xs text-slate-400 tabular-nums">
                    {form.description.length} / 2500
                  </span>
                </div>
                <textarea
                  id="sup-desc"
                  rows={4}
                  required
                  maxLength={2500}
                  placeholder="Describe lo sucedido, pasos realizados o el número de trámite relacionado..."
                  value={form.description}
                  onChange={(e) => updateField('description', e.target.value)}
                  aria-invalid={Boolean(fieldErrors.description)}
                  className={`mt-1.5 w-full rounded-lg border bg-[#0B1D33] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0AA35F]/40 resize-y ${
                    fieldErrors.description
                      ? 'border-red-400'
                      : 'border-white/15 focus:border-[#0AA35F]'
                  }`}
                />
                {fieldErrors.description && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-red-300">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {fieldErrors.description}
                  </p>
                )}
              </div>

              {/* Submit footer */}
              <div className="pt-2 border-t border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <p className="text-xs text-slate-300">
                  Categoría activa:{' '}
                  <strong className="font-semibold text-white">{form.category}</strong> · Se genera
                  folio automático en PostgreSQL.
                </p>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0AA35F] px-6 py-3 text-sm font-semibold text-white hover:bg-[#08884E] disabled:opacity-60 disabled:cursor-not-allowed transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white whitespace-nowrap shrink-0"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  {submitting ? 'Registrando ticket...' : 'Registrar ticket de soporte'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
