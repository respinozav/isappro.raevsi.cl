import {useState, type KeyboardEvent} from 'react';
import {CheckCircle2, Sparkles, UserCheck, UserRound} from 'lucide-react';
import {BrandLogo} from './components/BrandLogo';
import {DirectContactForm} from './components/DirectContactForm';
import {FreeAgentForm} from './components/FreeAgentForm';

type ActiveTab = 'agente_libre' | 'contacto_directo';

const TABS: Array<{
  id: ActiveTab;
  tabId: string;
  badge: string;
  title: string;
  subtitle: string;
}> = [
  {
    id: 'agente_libre',
    tabId: 'tab-agente-libre',
    badge: 'Opción 01',
    title: 'Agente Libre',
    subtitle: 'Datos del agente + cliente',
  },
  {
    id: 'contacto_directo',
    tabId: 'tab-contacto-directo',
    badge: 'Opción 02',
    title: 'Contacto Directo',
    subtitle: 'Solo datos del cliente',
  },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('agente_libre');

  function handleTabKeyDown(e: KeyboardEvent<HTMLButtonElement>, idx: number) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const nextIdx = e.key === 'ArrowRight' ? (idx + 1) % TABS.length : (idx - 1 + TABS.length) % TABS.length;
      const nextTab = TABS[nextIdx];
      setActiveTab(nextTab.id);
      document.getElementById(nextTab.tabId)?.focus();
    }
  }

  return (
    <div className="min-h-dvh bg-[#F7F9FB] text-[#102845] flex flex-col">
      {/* Compact brand header (no menu, no action button) */}
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 py-3">
          <a
            href="#inicio"
            className="inline-flex items-center gap-2.5 text-base sm:text-lg font-extrabold tracking-tight text-[#102845] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0AA35F]"
          >
            <BrandLogo size="sm" />
            <span className="font-display">ISAPPRO</span>
          </a>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0AA35F]/10 border border-[#0AA35F]/25 px-3 py-1 text-[11px] sm:text-xs font-semibold text-[#08884E] whitespace-nowrap">
            <Sparkles className="h-3.5 w-3.5 text-[#0AA35F] shrink-0" aria-hidden="true" />
            Atención Digital
          </span>
        </div>
      </header>

      <main id="inicio" className="flex-1">
        {/* Mobile-first compact hero so tabs & form appear above the fold on Instagram */}
        <section className="border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 sm:py-10 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#102845]/5 px-3 py-1 text-xs font-semibold text-[#102845]">
                <span className="h-2 w-2 rounded-full bg-[#0AA35F]" aria-hidden="true" />
                <span>Canales Oficiales ISAPPRO</span>
              </div>

              <h1 className="mt-3 text-[clamp(1.65rem,1rem+2.8vw,2.9rem)] leading-[1.12] font-extrabold tracking-tight text-[#102845] text-balance">
                Elige tu canal de ingreso
              </h1>

              <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-slate-600 max-w-xl text-pretty">
                Selecciona si ingresas como <strong>Agente Libre</strong> o mediante{' '}
                <strong>Contacto Directo</strong> para registrar tus datos al instante.
              </p>
            </div>

            {/* Decorative showcase card on desktop only so mobile Instagram users see tabs immediately */}
            <div className="hidden lg:block lg:col-span-5">
              <div className="rounded-2xl bg-[#102845] p-6 text-white border border-[#1E3B5F] relative overflow-hidden">
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#0AA35F] via-[#0AA35F] to-[#F4A51C]"
                />
                <div className="flex items-center gap-4">
                  <div className="rounded-full p-1 bg-white/10 shrink-0">
                    <BrandLogo size="md" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">
                      Sistema oficial de captura ISAPPRO
                    </p>
                    <p className="mt-0.5 text-xs text-slate-300">
                      Validación automática de RUT y respuesta rápida
                    </p>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-white/10 space-y-2 text-xs text-slate-300">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#0AA35F] shrink-0" aria-hidden="true" />
                    <span>01. Agente Libre (Agente + Cliente)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <UserRound className="h-3.5 w-3.5 text-[#F4A51C] shrink-0" aria-hidden="true" />
                    <span>02. Contacto Directo (Solo Cliente)</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Eye-catching Interactive Tabs + Active Form */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 py-6 sm:py-10">
          <div
            role="tablist"
            aria-label="Seleccionar formulario de contacto"
            className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mb-6 sm:mb-8"
          >
            {TABS.map((tab, idx) => {
              const selected = activeTab === tab.id;
              const isFreeAgent = tab.id === 'agente_libre';
              return (
                <button
                  key={tab.id}
                  id={tab.tabId}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`group relative flex items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3.5 sm:px-6 sm:py-4 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0AA35F] ${
                    selected
                      ? isFreeAgent
                        ? 'border-[#0AA35F] bg-gradient-to-r from-[#0AA35F] to-[#08884E] text-white shadow-md shadow-[#0AA35F]/20'
                        : 'border-[#F4A51C] bg-gradient-to-r from-[#102845] to-[#173963] text-white shadow-md shadow-[#102845]/20'
                      : 'border-slate-200 bg-white text-[#102845] hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${
                        selected
                          ? isFreeAgent
                            ? 'bg-white/20 text-white'
                            : 'bg-[#F4A51C] text-[#102845]'
                          : isFreeAgent
                            ? 'bg-[#0AA35F]/10 text-[#0AA35F] border border-[#0AA35F]/25'
                            : 'bg-[#F4A51C]/15 text-[#F4A51C] border border-[#F4A51C]/35'
                      }`}
                    >
                      {isFreeAgent ? (
                        <UserCheck className="h-5 w-5" aria-hidden="true" />
                      ) : (
                        <UserRound className="h-5 w-5" aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          selected
                            ? isFreeAgent
                              ? 'bg-white/20 text-white'
                              : 'bg-[#F4A51C]/20 text-[#F4A51C]'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {tab.badge}
                      </span>
                      <p className="mt-1 font-display text-base sm:text-lg font-extrabold leading-tight">
                        {tab.title}
                      </p>
                      <p
                        className={`text-xs mt-0.5 ${
                          selected ? 'text-white/85' : 'text-slate-500'
                        }`}
                      >
                        {tab.subtitle}
                      </p>
                    </div>
                  </div>

                  {/* Active shape indicator (non-color cue for WCAG 1.4.1) */}
                  <span
                    aria-hidden="true"
                    className={`shrink-0 flex h-6 w-6 items-center justify-center rounded-full border-2 transition-all ${
                      selected
                        ? 'border-white bg-white text-[#102845]'
                        : 'border-slate-300 bg-transparent text-transparent'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                  </span>
                </button>
              );
            })}
          </div>

          <div
            role="tabpanel"
            aria-labelledby="tab-agente-libre"
            hidden={activeTab !== 'agente_libre'}
          >
            {activeTab === 'agente_libre' && <FreeAgentForm />}
          </div>

          <div
            role="tabpanel"
            aria-labelledby="tab-contacto-directo"
            hidden={activeTab !== 'contacto_directo'}
          >
            {activeTab === 'contacto_directo' && <DirectContactForm />}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-5 sm:py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 text-center sm:text-left">
          <div className="flex items-center gap-2">
            <BrandLogo size="xs" />
            <span className="font-display font-bold text-[#102845]">ISAPPRO</span>
            <span aria-hidden="true">·</span>
            <span>© {new Date().getFullYear()} Todos los derechos reservados</span>
          </div>
          <span className="text-slate-400">Registro rápido móvil y web</span>
        </div>
      </footer>
    </div>
  );
}
