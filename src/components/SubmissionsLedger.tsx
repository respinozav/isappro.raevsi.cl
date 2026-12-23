import {useCallback, useEffect, useState} from 'react';
import {AlertCircle, Inbox, RefreshCw, Trash2} from 'lucide-react';
import type {SubmissionRecord, SubmissionsResponse} from '../types/contact';

interface SubmissionsLedgerProps {
  refreshSignal: number;
}

type FilterType = 'all' | 'commercial' | 'support';

function formatTimestamp(iso: string): string {
  try {
    return new Intl.DateTimeFormat('es-MX', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function SubmissionsLedger({refreshSignal}: SubmissionsLedgerProps) {
  const [filter, setFilter] = useState<FilterType>('all');
  const [items, setItems] = useState<SubmissionRecord[]>([]);
  const [counts, setCounts] = useState({total: 0, commercial: 0, support: 0});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingRef, setDeletingRef] = useState<string | null>(null);

  const loadSubmissions = useCallback(async (selectedFilter: FilterType) => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/submissions?type=${selectedFilter}`);
      if (!response.ok) {
        throw new Error('Error cargando registros');
      }
      const data = (await response.json()) as SubmissionsResponse;
      setItems(data.items);
      setCounts(data.counts);
    } catch {
      setError('No se pudieron cargar los registros desde el backend de Python.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSubmissions(filter);
  }, [filter, refreshSignal, loadSubmissions]);

  async function handleDelete(reference: string) {
    setDeletingRef(reference);
    try {
      const response = await fetch(`/api/submissions/${encodeURIComponent(reference)}`, {
        method: 'DELETE',
      });
      if (response.ok) {
        await loadSubmissions(filter);
      }
    } finally {
      setDeletingRef(null);
    }
  }

  return (
    <section id="registros" className="scroll-mt-24">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-[#0AA35F]">03. Persistencia en Python + PostgreSQL</p>
          <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#102845] [text-wrap:balance]">
            Registros guardados en vivo
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Interactive Filter Controls */}
          <div
            role="tablist"
            aria-label="Filtrar envíos por formulario"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 p-1"
          >
            {(
              [
                {key: 'all', label: `Todos (${counts.total})`},
                {key: 'commercial', label: `Comercial (${counts.commercial})`},
                {key: 'support', label: `Soporte (${counts.support})`},
              ] as const
            ).map((tab) => {
              const active = filter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(tab.key)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium tabular-nums transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0AA35F] ${
                    active
                      ? 'bg-white text-[#102845] shadow-xs'
                      : 'text-slate-600 hover:text-[#102845]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => void loadSubmissions(filter)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-[#102845] hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Actualizar
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        {error ? (
          <div className="flex items-center gap-2.5 p-6 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : loading && items.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Consultando base de datos PostgreSQL en Python...
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center">
            <Inbox className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold text-[#102845]">
              Aún no hay envíos registrados en esta vista
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Completa cualquiera de los dos formularios superiores para verificar el guardado real
              en el backend de Python.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {items.map((item) => (
              <article
                key={item.reference}
                className="p-5 sm:px-7 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between hover:bg-[#F7F9FB]/70 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  {/* Quiet unboxed metadata line */}
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-medium text-[#102845] tabular-nums">
                      {item.reference}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        item.form_type === 'commercial'
                          ? 'font-medium text-[#0AA35F]'
                          : 'font-medium text-[#102845]'
                      }
                    >
                      {item.form_type === 'commercial' ? 'Comercial' : 'Soporte'}
                    </span>
                    {item.priority && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            item.priority === 'critica'
                              ? 'font-medium text-[#B45309]'
                              : 'text-slate-600'
                          }
                        >
                          Prioridad {item.priority}
                        </span>
                      </>
                    )}
                    {item.team_size && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">Equipo {item.team_size}</span>
                      </>
                    )}
                    {item.client_code && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{item.client_code}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <time dateTime={item.created_at} className="tabular-nums">
                      {formatTimestamp(item.created_at)}
                    </time>
                  </div>

                  <h3 className="mt-1.5 text-sm font-semibold text-[#102845]">{item.subject}</h3>

                  <p className="mt-1 text-sm text-slate-600 leading-relaxed line-clamp-2">
                    {item.message}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-medium text-slate-700">{item.full_name}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.email}</span>
                    {item.phone && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{item.phone}</span>
                      </>
                    )}
                    {item.sla_estimate && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>SLA: {item.sla_estimate}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-end shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleDelete(item.reference)}
                    disabled={deletingRef === item.reference}
                    aria-label={`Eliminar registro ${item.reference}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Eliminar
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
