import {useState, type FormEvent} from 'react';
import {AlertCircle, CheckCircle2, RotateCcw, Send, UserRound} from 'lucide-react';
import {BrandLogo} from './BrandLogo';
import {
  type ApiErrorResponse,
  type SubmissionCreateResponse,
  type SubmissionRecord,
} from '../types/contact';
import {formatRutInput, validateClientFields} from '../utils/validation';

interface DirectContactFormProps {
  onSubmitted?: (record: SubmissionRecord) => void;
}

interface DirectContactState {
  client_name: string;
  client_rut: string;
  client_phone: string;
  client_email: string;
  website: string; // honeypot
}

const INITIAL_STATE: DirectContactState = {
  client_name: '',
  client_rut: '',
  client_phone: '',
  client_email: '',
  website: '',
};

export function DirectContactForm({onSubmitted}: DirectContactFormProps) {
  const [form, setForm] = useState<DirectContactState>(INITIAL_STATE);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<SubmissionRecord | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    const clientErrors = validateClientFields(form);
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const response = await fetch('/api/contact/contacto-directo', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(form),
      });

      const data = (await response.json()) as SubmissionCreateResponse & ApiErrorResponse;
      if (!response.ok) {
        if (data.field_errors) {
          setFieldErrors(data.field_errors);
        }
        setFormError(data.error || 'No se pudo registrar el contacto directo.');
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

  function updateField<K extends keyof DirectContactState>(key: K, value: DirectContactState[K]) {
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
    <div id="contacto-directo" className="rounded-2xl bg-[#102845] text-white border border-[#1E3B5F] overflow-hidden">
      <div className="px-4 sm:px-7 lg:px-10 py-5 border-b border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <BrandLogo size="md" />
          <div>
            <h2 className="text-base sm:text-lg font-bold tracking-tight text-white">
              Contacto Directo ISAPPRO
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Ingreso directo de los datos del cliente sin agente intermediario
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-2 rounded-full bg-[#0B1D33] px-3.5 py-1.5 text-xs font-medium text-[#34D399] self-start sm:self-auto">
          <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Solo datos del cliente</span>
        </div>
      </div>

      <div className="p-4 sm:p-7 lg:p-10">
        {confirmed ? (
          <div className="max-w-2xl mx-auto py-4 text-center sm:text-left" role="status" aria-live="polite">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#0AA35F]/20 text-[#34D399]">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-xl sm:text-2xl font-bold tracking-tight text-white">
              Contacto directo registrado
            </h3>
            <p className="mt-2 text-sm text-slate-300 leading-relaxed text-pretty">
              Los datos del cliente fueron validados y registrados correctamente.
            </p>

            <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5 rounded-xl border border-white/10 bg-[#0B1D33] p-4 sm:p-5 text-sm text-left">
              <div>
                <dt className="text-xs text-slate-400">Folio de referencia</dt>
                <dd className="mt-1 font-mono font-medium text-[#34D399] tabular-nums">
                  {confirmed.reference}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Cliente</dt>
                <dd className="mt-1 font-medium text-white">{confirmed.client_name}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">RUT</dt>
                <dd className="mt-1 font-mono font-medium text-white tabular-nums">
                  {confirmed.client_rut}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Teléfono / Correo</dt>
                <dd className="mt-1 font-medium text-white break-all">
                  {confirmed.client_phone} · {confirmed.client_email}
                </dd>
              </div>
            </dl>

            <div className="mt-6">
              <button
                type="button"
                onClick={handleReset}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-5 py-3 text-sm font-medium text-white hover:bg-white/10 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0AA35F]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Registrar otro contacto
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate aria-label="Formulario Contacto Directo" className="space-y-5">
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
                className="flex items-start gap-2.5 rounded-xl border border-red-400/30 bg-red-500/15 px-4 py-3 text-sm text-red-100"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-300" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
              <div>
                <label htmlFor="dir-client-name" className="block text-sm font-medium text-slate-200">
                  Nombre <span className="text-[#34D399]">*</span>
                </label>
                <input
                  id="dir-client-name"
                  name="client_name"
                  type="text"
                  required
                  autoComplete="name"
                  enterKeyHint="next"
                  placeholder="Nombre del cliente"
                  value={form.client_name}
                  onChange={(e) => updateField('client_name', e.target.value)}
                  aria-invalid={Boolean(fieldErrors.client_name)}
                  className={`mt-1.5 w-full rounded-xl border bg-[#0B1D33] px-3.5 py-2.5 text-base sm:text-sm text-white placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0AA35F]/35 ${
                    fieldErrors.client_name
                      ? 'border-red-400 focus:border-red-400'
                      : 'border-white/15 focus:border-[#0AA35F]'
                  }`}
                />
                {fieldErrors.client_name && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-red-300">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {fieldErrors.client_name}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="dir-client-rut" className="block text-sm font-medium text-slate-200">
                  RUT <span className="text-[#34D399]">*</span>
                </label>
                <input
                  id="dir-client-rut"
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
                  className={`mt-1.5 w-full rounded-xl border bg-[#0B1D33] px-3.5 py-2.5 font-mono text-base sm:text-sm text-white placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0AA35F]/35 ${
                    fieldErrors.client_rut
                      ? 'border-red-400 focus:border-red-400'
                      : 'border-white/15 focus:border-[#0AA35F]'
                  }`}
                />
                {fieldErrors.client_rut && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-red-300">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {fieldErrors.client_rut}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="dir-client-phone" className="block text-sm font-medium text-slate-200">
                  Teléfono <span className="text-[#34D399]">*</span>
                </label>
                <input
                  id="dir-client-phone"
                  name="client_phone"
                  type="tel"
                  inputMode="tel"
                  required
                  autoComplete="tel"
                  enterKeyHint="next"
                  placeholder="+56 9 1234 5678"
                  value={form.client_phone}
                  onChange={(e) => updateField('client_phone', e.target.value)}
                  aria-invalid={Boolean(fieldErrors.client_phone)}
                  className={`mt-1.5 w-full rounded-xl border bg-[#0B1D33] px-3.5 py-2.5 text-base sm:text-sm text-white placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0AA35F]/35 ${
                    fieldErrors.client_phone
                      ? 'border-red-400 focus:border-red-400'
                      : 'border-white/15 focus:border-[#0AA35F]'
                  }`}
                />
                {fieldErrors.client_phone && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-red-300">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {fieldErrors.client_phone}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="dir-client-email" className="block text-sm font-medium text-slate-200">
                  Correo <span className="text-[#34D399]">*</span>
                </label>
                <input
                  id="dir-client-email"
                  name="client_email"
                  type="email"
                  inputMode="email"
                  required
                  autoComplete="email"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="done"
                  placeholder="cliente@correo.cl"
                  value={form.client_email}
                  onChange={(e) => updateField('client_email', e.target.value)}
                  aria-invalid={Boolean(fieldErrors.client_email)}
                  className={`mt-1.5 w-full rounded-xl border bg-[#0B1D33] px-3.5 py-2.5 text-base sm:text-sm text-white placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0AA35F]/35 ${
                    fieldErrors.client_email
                      ? 'border-red-400 focus:border-red-400'
                      : 'border-white/15 focus:border-[#0AA35F]'
                  }`}
                />
                {fieldErrors.client_email && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-red-300">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {fieldErrors.client_email}
                  </p>
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <p className="text-xs text-slate-300">
                Los campos marcados con <span className="text-[#34D399] font-semibold">*</span> son obligatorios.
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#0AA35F] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#08884E] disabled:opacity-60 disabled:cursor-not-allowed transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white whitespace-nowrap shrink-0"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                {submitting ? 'Guardando...' : 'Registrar Contacto Directo'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
