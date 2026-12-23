import {useState, type FormEvent} from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Mail,
  Phone,
  RotateCcw,
  UserCheck,
  Users,
} from 'lucide-react';
import {BrandLogo} from './BrandLogo';
import {
  type ApiErrorResponse,
  type SubmissionCreateResponse,
  type SubmissionRecord,
} from '../types/contact';
import {
  EMAIL_REGEX,
  PHONE_REGEX,
  formatRutInput,
  validateClientFields,
} from '../utils/validation';

interface FreeAgentFormProps {
  onSubmitted?: (record: SubmissionRecord) => void;
}

interface FreeAgentFormState {
  agent_name: string;
  agent_phone: string;
  agent_email: string;
  client_name: string;
  client_rut: string;
  client_phone: string;
  client_email: string;
  website: string; // honeypot
}

const INITIAL_STATE: FreeAgentFormState = {
  agent_name: '',
  agent_phone: '',
  agent_email: '',
  client_name: '',
  client_rut: '',
  client_phone: '',
  client_email: '',
  website: '',
};

export function FreeAgentForm({onSubmitted}: FreeAgentFormProps) {
  const [form, setForm] = useState<FreeAgentFormState>(INITIAL_STATE);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<SubmissionRecord | null>(null);

  function validateClient(): Record<string, string> {
    const errors = validateClientFields(form);
    if (form.agent_name.trim().length < 2) {
      errors.agent_name = 'Ingresa el nombre del agente libre (mínimo 2 caracteres).';
    }
    if (!PHONE_REGEX.test(form.agent_phone.trim())) {
      errors.agent_phone = 'Ingresa un teléfono válido del agente libre.';
    }
    if (!EMAIL_REGEX.test(form.agent_email.trim())) {
      errors.agent_email = 'Ingresa un correo válido del agente libre.';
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
      const response = await fetch('/api/contact/agente-libre', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(form),
      });

      const data = (await response.json()) as SubmissionCreateResponse & ApiErrorResponse;
      if (!response.ok) {
        if (data.field_errors) {
          setFieldErrors(data.field_errors);
        }
        setFormError(data.error || 'No se pudo registrar el envío.');
        return;
      }

      setConfirmed(data.submission);
      onSubmitted?.(data.submission);
    } catch {
      setFormError('No pudimos conectar con el servidor. Intenta nuevamente.');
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

  function updateField<K extends keyof FreeAgentFormState>(key: K, value: FreeAgentFormState[K]) {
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
    <div id="agente-libre" className="grid grid-cols-1 lg:grid-cols-12 items-stretch rounded-2xl overflow-hidden border border-slate-200 bg-white">
      {/* Left Brand Panel — below form on mobile so Instagram visitors see inputs first */}
      <aside className="order-2 lg:order-1 lg:col-span-5 bg-[#102845] text-white p-5 sm:p-8 lg:p-10 flex flex-col justify-between relative">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#0AA35F] via-[#0AA35F] to-[#F4A51C]"
        />

        <div>
          <div className="flex items-center gap-3.5">
            <BrandLogo size="md" />
            <div>
              <p className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-white">
                ISAPPRO
              </p>
              <p className="text-xs sm:text-sm text-slate-300 mt-0.5">Canal Agente Libre</p>
            </div>
          </div>

          <p className="mt-5 sm:mt-7 text-sm sm:text-[15px] leading-relaxed text-slate-200 text-pretty">
            Ingresa primero los datos de contacto del agente libre que deriva la gestión y luego los
            antecedentes del cliente.
          </p>

          <ol className="mt-6 space-y-4 border-t border-white/10 pt-5">
            <li className="flex gap-3">
              <span className="font-mono text-xs font-medium text-[#0AA35F] pt-0.5 tabular-nums">
                01.
              </span>
              <div>
                <p className="text-sm font-semibold text-white">Datos del Agente Libre</p>
                <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                  Nombre, teléfono y correo del agente que registra al cliente.
                </p>
              </div>
            </li>
            <li className="flex gap-3">
              <span className="font-mono text-xs font-medium text-[#F4A51C] pt-0.5 tabular-nums">
                02.
              </span>
              <div>
                <p className="text-sm font-semibold text-white">Datos del Cliente</p>
                <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                  Nombre completo, RUT validado, teléfono y correo del cliente.
                </p>
              </div>
            </li>
          </ol>
        </div>

        <div className="mt-6 pt-5 border-t border-white/10 space-y-2.5 text-xs sm:text-sm text-slate-200">
          <div className="flex items-center gap-2.5">
            <UserCheck className="h-4 w-4 text-[#0AA35F] shrink-0" aria-hidden="true" />
            <span>Validación automática de RUT chileno</span>
          </div>
          <div className="flex items-center gap-2.5">
            <Mail className="h-4 w-4 text-[#0AA35F] shrink-0" aria-hidden="true" />
            <span>Seguimiento por correo y teléfono</span>
          </div>
          <div className="flex items-center gap-2.5">
            <Phone className="h-4 w-4 text-[#F4A51C] shrink-0" aria-hidden="true" />
            <span>Confirmación inmediata en pantalla</span>
          </div>
        </div>
      </aside>

      {/* Right Form Panel — first on mobile */}
      <div className="order-1 lg:order-2 lg:col-span-7 p-4 sm:p-7 lg:p-10 flex flex-col justify-center">
        {confirmed ? (
          <div className="py-4 sm:py-6" role="status" aria-live="polite">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#0AA35F]/10 text-[#0AA35F]">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-xl sm:text-2xl font-bold tracking-tight text-[#102845]">
              Registro de Agente Libre guardado
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed max-w-lg text-pretty">
              Los datos del agente libre y del cliente fueron recibidos correctamente.
            </p>

            <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5 rounded-xl border border-slate-200 bg-[#F7F9FB] p-4 sm:p-5 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Folio de referencia</dt>
                <dd className="mt-1 font-mono font-medium text-[#102845] tabular-nums">
                  {confirmed.reference}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Agente Libre</dt>
                <dd className="mt-1 font-medium text-[#102845]">{confirmed.agent_name}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Cliente</dt>
                <dd className="mt-1 font-medium text-[#102845]">{confirmed.client_name}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">RUT Cliente</dt>
                <dd className="mt-1 font-mono font-medium text-[#102845] tabular-nums">
                  {confirmed.client_rut}
                </dd>
              </div>
            </dl>

            <div className="mt-6">
              <button
                type="button"
                onClick={handleReset}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-[#102845] hover:bg-slate-50 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0AA35F]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Ingresar otro registro
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate aria-label="Formulario Agente Libre" className="space-y-5">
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
                className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}

            {/* Grupo 1: Agente Libre */}
            <fieldset className="space-y-3.5 rounded-xl border border-slate-200 bg-[#F7F9FB]/70 p-4 sm:p-5">
              <legend className="flex items-center gap-2 px-2 text-xs font-bold uppercase tracking-wider text-[#0AA35F]">
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Agente Libre
              </legend>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label htmlFor="agl-agent-name" className="block text-sm font-medium text-[#102845]">
                    Nombre <span className="text-[#0AA35F]">*</span>
                  </label>
                  <input
                    id="agl-agent-name"
                    name="agent_name"
                    type="text"
                    required
                    autoComplete="name"
                    enterKeyHint="next"
                    placeholder="Nombre del agente libre"
                    value={form.agent_name}
                    onChange={(e) => updateField('agent_name', e.target.value)}
                    aria-invalid={Boolean(fieldErrors.agent_name)}
                    className={`mt-1.5 w-full rounded-xl border bg-white px-3.5 py-2.5 text-base sm:text-sm text-[#102845] placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0AA35F]/25 ${
                      fieldErrors.agent_name
                        ? 'border-red-400 focus:border-red-500'
                        : 'border-slate-300 focus:border-[#0AA35F]'
                    }`}
                  />
                  {fieldErrors.agent_name && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-red-700">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {fieldErrors.agent_name}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="agl-agent-phone" className="block text-sm font-medium text-[#102845]">
                    Teléfono <span className="text-[#0AA35F]">*</span>
                  </label>
                  <input
                    id="agl-agent-phone"
                    name="agent_phone"
                    type="tel"
                    inputMode="tel"
                    required
                    autoComplete="tel"
                    enterKeyHint="next"
                    placeholder="+56 9 1234 5678"
                    value={form.agent_phone}
                    onChange={(e) => updateField('agent_phone', e.target.value)}
                    aria-invalid={Boolean(fieldErrors.agent_phone)}
                    className={`mt-1.5 w-full rounded-xl border bg-white px-3.5 py-2.5 text-base sm:text-sm text-[#102845] placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0AA35F]/25 ${
                      fieldErrors.agent_phone
                        ? 'border-red-400 focus:border-red-500'
                        : 'border-slate-300 focus:border-[#0AA35F]'
                    }`}
                  />
                  {fieldErrors.agent_phone && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-red-700">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {fieldErrors.agent_phone}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="agl-agent-email" className="block text-sm font-medium text-[#102845]">
                    Correo <span className="text-[#0AA35F]">*</span>
                  </label>
                  <input
                    id="agl-agent-email"
                    name="agent_email"
                    type="email"
                    inputMode="email"
                    required
                    autoComplete="email"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    enterKeyHint="next"
                    placeholder="agente@correo.cl"
                    value={form.agent_email}
                    onChange={(e) => updateField('agent_email', e.target.value)}
                    aria-invalid={Boolean(fieldErrors.agent_email)}
                    className={`mt-1.5 w-full rounded-xl border bg-white px-3.5 py-2.5 text-base sm:text-sm text-[#102845] placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0AA35F]/25 ${
                      fieldErrors.agent_email
                        ? 'border-red-400 focus:border-red-500'
                        : 'border-slate-300 focus:border-[#0AA35F]'
                    }`}
                  />
                  {fieldErrors.agent_email && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-red-700">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {fieldErrors.agent_email}
                    </p>
                  )}
                </div>
              </div>
            </fieldset>

            {/* Grupo 2: Cliente */}
            <fieldset className="space-y-3.5 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
              <legend className="flex items-center gap-2 px-2 text-xs font-bold uppercase tracking-wider text-[#102845]">
                <Users className="h-3.5 w-3.5 text-[#F4A51C]" aria-hidden="true" />
                Cliente
              </legend>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="agl-client-name" className="block text-sm font-medium text-[#102845]">
                    Nombre <span className="text-[#0AA35F]">*</span>
                  </label>
                  <input
                    id="agl-client-name"
                    name="client_name"
                    type="text"
                    required
                    enterKeyHint="next"
                    placeholder="Nombre del cliente"
                    value={form.client_name}
                    onChange={(e) => updateField('client_name', e.target.value)}
                    aria-invalid={Boolean(fieldErrors.client_name)}
                    className={`mt-1.5 w-full rounded-xl border bg-white px-3.5 py-2.5 text-base sm:text-sm text-[#102845] placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0AA35F]/25 ${
                      fieldErrors.client_name
                        ? 'border-red-400 focus:border-red-500'
                        : 'border-slate-300 focus:border-[#0AA35F]'
                    }`}
                  />
                  {fieldErrors.client_name && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-red-700">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {fieldErrors.client_name}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="agl-client-rut" className="block text-sm font-medium text-[#102845]">
                    RUT <span className="text-[#0AA35F]">*</span>
                  </label>
                  <input
                    id="agl-client-rut"
                    name="client_rut"
                    type="text"
                    required
                    autoCorrect="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    enterKeyHint="next"
                    placeholder="12.345.678-9"
                    value={form.client_rut}
                    onChange={(e) => updateField('client_rut', formatRutInput(e.target.value))}
                    aria-invalid={Boolean(fieldErrors.client_rut)}
                    className={`mt-1.5 w-full rounded-xl border bg-white px-3.5 py-2.5 font-mono text-base sm:text-sm text-[#102845] placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0AA35F]/25 ${
                      fieldErrors.client_rut
                        ? 'border-red-400 focus:border-red-500'
                        : 'border-slate-300 focus:border-[#0AA35F]'
                    }`}
                  />
                  {fieldErrors.client_rut && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-red-700">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {fieldErrors.client_rut}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="agl-client-phone" className="block text-sm font-medium text-[#102845]">
                    Teléfono <span className="text-[#0AA35F]">*</span>
                  </label>
                  <input
                    id="agl-client-phone"
                    name="client_phone"
                    type="tel"
                    inputMode="tel"
                    required
                    enterKeyHint="next"
                    placeholder="+56 9 8765 4321"
                    value={form.client_phone}
                    onChange={(e) => updateField('client_phone', e.target.value)}
                    aria-invalid={Boolean(fieldErrors.client_phone)}
                    className={`mt-1.5 w-full rounded-xl border bg-white px-3.5 py-2.5 text-base sm:text-sm text-[#102845] placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0AA35F]/25 ${
                      fieldErrors.client_phone
                        ? 'border-red-400 focus:border-red-500'
                        : 'border-slate-300 focus:border-[#0AA35F]'
                    }`}
                  />
                  {fieldErrors.client_phone && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-red-700">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {fieldErrors.client_phone}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="agl-client-email" className="block text-sm font-medium text-[#102845]">
                    Correo <span className="text-[#0AA35F]">*</span>
                  </label>
                  <input
                    id="agl-client-email"
                    name="client_email"
                    type="email"
                    inputMode="email"
                    required
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    enterKeyHint="done"
                    placeholder="cliente@correo.cl"
                    value={form.client_email}
                    onChange={(e) => updateField('client_email', e.target.value)}
                    aria-invalid={Boolean(fieldErrors.client_email)}
                    className={`mt-1.5 w-full rounded-xl border bg-white px-3.5 py-2.5 text-base sm:text-sm text-[#102845] placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0AA35F]/25 ${
                      fieldErrors.client_email
                        ? 'border-red-400 focus:border-red-500'
                        : 'border-slate-300 focus:border-[#0AA35F]'
                    }`}
                  />
                  {fieldErrors.client_email && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-red-700">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {fieldErrors.client_email}
                    </p>
                  )}
                </div>
              </div>
            </fieldset>

            <div className="pt-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <p className="text-xs text-slate-500">
                Los campos marcados con <span className="text-[#0AA35F] font-semibold">*</span>{' '}
                son obligatorios.
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#0AA35F] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#08884E] disabled:opacity-60 disabled:cursor-not-allowed transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#102845] whitespace-nowrap shrink-0"
              >
                {submitting ? 'Guardando...' : 'Registrar Agente Libre'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
