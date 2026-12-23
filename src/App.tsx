import {useState} from 'react';
import {ArrowDown, CheckCircle2, ShieldCheck} from 'lucide-react';
import {BrandLogo} from './components/BrandLogo';
import {CommercialContactForm} from './components/CommercialContactForm';
import {PythonBackendViewer} from './components/PythonBackendViewer';
import {SubmissionsLedger} from './components/SubmissionsLedger';
import {SupportContactForm} from './components/SupportContactForm';
import type {SubmissionRecord} from './types/contact';

export default function App() {
  const [refreshSignal, setRefreshSignal] = useState(0);

  function handleSubmissionCreated(_record: SubmissionRecord) {
    setRefreshSignal((prev) => prev + 1);
  }

  function scrollToSection(id: string) {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({behavior: 'smooth', block: 'start'});
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F9FB] text-[#102845] flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-3.5">
          {/* Zone 1: Brand mark + single-line wordmark */}
          <a
            href="#inicio"
            className="inline-flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-[#102845] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0AA35F]"
          >
            <BrandLogo size="sm" />
            <span className="font-display">ISAPPRO</span>
          </a>

          {/* Zone 2: 4 concise single-line text nav links */}
          <nav
            aria-label="Navegación principal"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a
              href="#formulario-comercial"
              className="hover:text-[#102845] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Comercial
            </a>
            <a
              href="#formulario-soporte"
              className="hover:text-[#102845] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Soporte
            </a>
            <a
              href="#registros"
              className="hover:text-[#102845] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Registros
            </a>
            <a
              href="#backend-python"
              className="hover:text-[#102845] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Backend Python
            </a>
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => scrollToSection('formulario-comercial')}
              className="rounded-lg bg-[#0AA35F] px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#08884E] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#102845]"
            >
              Contactar ahora
            </button>
          </div>
        </div>
      </header>

      <main id="inicio" className="flex-1">
        {/* Hero Section */}
        <section className="border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-6xl px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
                <span className="text-[#0AA35F]">ISAPPRO</span>
                <span aria-hidden="true">·</span>
                <span>Frontend en React</span>
                <span aria-hidden="true">·</span>
                <span>API REST en Python y PostgreSQL</span>
              </div>

              <h1 className="mt-4 text-[clamp(2.25rem,4vw,3.5rem)] leading-[1.08] font-extrabold tracking-tight text-[#102845] [text-wrap:balance]">
                Dos canales de contacto diseñados para ISAPPRO
              </h1>

              <p className="mt-5 text-base sm:text-lg leading-relaxed text-slate-600 max-w-2xl">
                Cada formulario responde a un estilo visual distinto basado en la identidad azul
                marino, verde esmeralda y ámbar de ISAPPRO, conectado en tiempo real a un servidor
                Python con validación en backend y almacenamiento en PostgreSQL.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => scrollToSection('formulario-comercial')}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#102845] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0B1D33] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0AA35F]"
                >
                  Ir al formulario comercial
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('formulario-soporte')}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-[#102845] hover:bg-slate-50 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0AA35F]"
                >
                  Ir a mesa de soporte
                </button>
              </div>
            </div>

            {/* Brand Showcase Card (right column) */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-[#102845] p-8 text-white border border-[#1E3B5F] relative overflow-hidden">
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#0AA35F] via-[#0AA35F] to-[#F4A51C]"
                />
                <div className="flex flex-col items-center text-center">
                  <div className="rounded-full p-1 bg-white/10">
                    <BrandLogo size="xl" />
                  </div>
                  <p className="mt-5 text-sm font-semibold text-white">
                    Sistema visual oficial de ISAPPRO
                  </p>
                  <p className="mt-1 text-xs text-slate-300">
                    Paleta extraída del emblema corporativo
                  </p>
                </div>

                <div className="mt-7 pt-6 border-t border-white/10 grid grid-cols-3 gap-3 text-center">
                  <div>
                    <div className="mx-auto h-7 w-full rounded-md bg-[#102845] border border-white/25" />
                    <p className="mt-2 font-mono text-[11px] text-slate-200">#102845</p>
                    <p className="text-[11px] text-slate-400">Navy base</p>
                  </div>
                  <div>
                    <div className="mx-auto h-7 w-full rounded-md bg-[#0AA35F]" />
                    <p className="mt-2 font-mono text-[11px] text-slate-200">#0AA35F</p>
                    <p className="text-[11px] text-slate-400">Esmeralda</p>
                  </div>
                  <div>
                    <div className="mx-auto h-7 w-full rounded-md bg-[#F4A51C]" />
                    <p className="mt-2 font-mono text-[11px] text-slate-200">#F4A51C</p>
                    <p className="text-[11px] text-slate-400">Ámbar</p>
                  </div>
                </div>

                <div className="mt-6 pt-5 border-t border-white/10 space-y-2 text-xs text-slate-300">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#0AA35F] shrink-0" aria-hidden="true" />
                    <span>01. Formulario comercial dividido (Navy + Blanco)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#F4A51C] shrink-0" aria-hidden="true" />
                    <span>02. Mesa de soporte ejecutiva con SLA (Navy oscuro)</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Main Content Stack */}
        <div className="mx-auto max-w-6xl px-6 py-14 space-y-20">
          <CommercialContactForm onSubmitted={handleSubmissionCreated} />
          <SupportContactForm onSubmitted={handleSubmissionCreated} />
          <SubmissionsLedger refreshSignal={refreshSignal} />
          <PythonBackendViewer />
        </div>
      </main>

      {/* Quiet Corporate Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2.5">
            <BrandLogo size="xs" />
            <span className="font-display font-bold text-[#102845]">ISAPPRO</span>
            <span aria-hidden="true">·</span>
            <span>© {new Date().getFullYear()} Todos los derechos reservados</span>
          </div>
          <div className="flex items-center gap-6">
            <a href="#formulario-comercial" className="hover:text-[#102845] transition-colors">
              Comercial
            </a>
            <a href="#formulario-soporte" className="hover:text-[#102845] transition-colors">
              Soporte
            </a>
            <a href="#registros" className="hover:text-[#102845] transition-colors">
              Registros
            </a>
            <a href="#backend-python" className="hover:text-[#102845] transition-colors">
              Python API
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
