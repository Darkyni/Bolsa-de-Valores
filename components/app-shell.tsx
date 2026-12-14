'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity, BarChart3, Bitcoin, Bookmark, BriefcaseBusiness, Moon, Sun, Sparkles,
  CircleDollarSign, Globe2, GraduationCap, CalendarDays,
  Landmark, LineChart, Newspaper, ShieldCheck, MoreHorizontal, BookOpen, X, Search,
} from 'lucide-react';
import { KryptonDataIcon } from '@/components/icons/krypton-data-icon';

const groups = [
  { label: 'Painel', items: [{ label: 'Visão geral', href: '/', icon: BarChart3 }] },
  { label: 'Investimentos', items: [
    { label: 'Krypton Investor', href: '/investor', icon: BriefcaseBusiness },
  ]},
  { label: 'Pesquisa', items: [
    { label: 'Pesquisa na Internet', href: '/intelligence', icon: Search },
  ]},
  { label: 'Mercados', items: [
    { label: 'Visão de mercado', href: '/markets', icon: Globe2 },
    { label: 'Melhores oportunidades', href: '/opportunities', icon: Sparkles },
    { label: 'Ações brasileiras', href: '/equities', icon: LineChart },
    { label: 'Ações globais', href: '/global-equities', icon: Globe2 },
    { label: 'Fundos imobiliários', href: '/fiis', icon: Landmark },
    { label: 'Fundos', href: '/funds', icon: BriefcaseBusiness },
    { label: 'Renda fixa', href: '/fixed-income', icon: CircleDollarSign },
    { label: 'Criptoativos', href: '/crypto', icon: Bitcoin },
    { label: 'Economia', href: '/economy', icon: Activity },
    { label: 'Laboratório', href: '/analysis-lab', icon: Activity },
  ]},
  { label: 'Explorar', items: [
    { label: 'Lista de observação', href: '/watchlist', icon: Bookmark },
    { label: 'Notícias', href: '/news', icon: Newspaper },
    { label: 'Fontes de dados', href: '/data-sources', icon: KryptonDataIcon },
    { label: 'Calendário', href: '/calendar', icon: CalendarDays },
  ]},
  { label: 'Aprender', items: [
    { label: 'Academia', href: '/academy', icon: GraduationCap },
    { label: 'Glossário', href: '/glossary', icon: BookOpen },
  ]},
];

const allItems = groups.flatMap((group) => group.items);
const labels = allItems.reduce<Record<string, string>>((acc, item) => {
  acc[item.href] = item.label;
  return acc;
}, {});

const primaryMobile = [
  { label: 'Início', href: '/', icon: BarChart3 },
  { label: 'Mercados', href: '/markets', icon: Globe2 },
  { label: 'Ações', href: '/equities', icon: LineChart },
  { label: 'Observação', href: '/watchlist', icon: Bookmark },
  { label: 'Academia', href: '/academy', icon: GraduationCap },
];

function isActive(pathname: string, href: string) {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(href + '/');
}

function MobileNavigation({ pathname }: { pathname: string }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const extraItems = allItems.filter((item) => !primaryMobile.some((primary) => primary.href === item.href));
  const extraActive = extraItems.some((item) => isActive(pathname, item.href));

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!moreOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [moreOpen]);

  return (
    <>
      {moreOpen && typeof document !== 'undefined' && createPortal(
        <>
          <button className="mobile-more-backdrop" type="button" aria-label="Fechar menu de módulos" onClick={() => setMoreOpen(false)} />
          <section className="mobile-more-panel" id="mobile-module-menu" role="dialog" aria-modal="true" aria-label="Todos os módulos">
            <div className="mobile-more-heading">
              <div><strong>Todos os módulos</strong><span>Acesse qualquer área da plataforma</span></div>
              <button type="button" onClick={() => setMoreOpen(false)} aria-label="Fechar menu"><X size={19}/></button>
            </div>
            {groups.map((group) => {
              const visibleItems = group.items.filter((item) => extraItems.some((extra) => extra.href === item.href));
              if (visibleItems.length === 0) return null;
              return <div className="mobile-more-group" key={group.label}>
                <h2>{group.label}</h2>
                {visibleItems.map(({ label, href, icon: Icon }) => {
                  const active = isActive(pathname, href);
                  return <Link key={href} href={href} className={active ? 'active' : undefined} aria-current={active ? 'page' : undefined} onClick={() => setMoreOpen(false)}>
                    <Icon size={18}/><span>{label}</span>
                  </Link>;
                })}
              </div>;
            })}
          </section>
        </>,
        document.body
      )}
      <nav className="mobile-bottom-nav" aria-label="Navegação principal">
        {primaryMobile.map(({ label, href, icon: Icon }) => {
          const active = isActive(pathname, href);
          return <Link key={href} href={href} className={`mobile-bottom-link${active ? ' active' : ''}`} aria-current={active ? 'page' : undefined}>
            <Icon size={20} strokeWidth={active ? 2.3 : 1.8}/><span>{label}</span>
          </Link>;
        })}
        <button type="button" className={`mobile-more-trigger${moreOpen || extraActive ? ' active' : ''}`}
          aria-expanded={moreOpen} aria-controls="mobile-module-menu" onClick={() => setMoreOpen((value) => !value)}>
          {moreOpen ? <X size={20}/> : <MoreHorizontal size={20}/>}<span>Mais</span>
        </button>
      </nav>
    </>
  );
}

function EyeComfortToggle() {
  const [night, setNight] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem('finance-eye-comfort');
    const enabled = saved === 'night';
    setNight(enabled);
    document.documentElement.dataset.theme = enabled ? 'night' : 'light';
    document.documentElement.style.colorScheme = enabled ? 'dark' : 'light';
  }, []);

  function toggle() {
    const next = !night;
    setNight(next);
    document.documentElement.dataset.theme = next ? 'night' : 'light';
    document.documentElement.style.colorScheme = next ? 'dark' : 'light';
    window.localStorage.setItem('finance-eye-comfort', next ? 'night' : 'light');
  }

  return (
    <button type="button" className="eye-comfort-toggle" onClick={toggle}
      aria-label={night ? 'Alternar para modo claro' : 'Alternar para modo noturno'}
      aria-pressed={night} title={night ? 'Desativar modo noturno' : 'Ativar modo noturno'}>
      {night ? <Sun size={16}/> : <Moon size={16}/>}
      <span>{night ? 'Modo claro' : 'Modo noturno'}</span>
    </button>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    let cancelled = false;
    void navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((registration) => {
        if (cancelled) return;
        void registration.update();
      })
      .catch(() => {
        // A plataforma continua funcionando normalmente sem cache offline.
      });
    return () => { cancelled = true; };
  }, []);

  return (
    <>
      <div className="app-frame">
        <aside className="app-sidebar" style={{ backgroundColor: "#eee9f3", backgroundImage: "none", color: "#342b3d", borderRight: "1px solid #ddd4e6" }}>
          <Link href="/" className="app-brand" aria-label="Krypton — Fortaleza da Solidão — início">
            <span className="app-brand-mark-exact"><Image src="/krypton-crystal.webp" alt="Símbolo cristalino de Krypton" width={64} height={64} priority unoptimized /></span>
            <span className="app-brand-copy"><strong>KRYPTON</strong><small>FORTALEZA DA SOLIDÃO</small></span>
          </Link>
          <div className="app-workspace-label">CENTRAL DE COMANDO</div>
          <nav className="app-navigation" aria-label="Navegação principal">
            {groups.map((group) => (
              <section className="app-nav-group" key={group.label}>
                <h2>{group.label}</h2>
                {group.items.map(({ label, href, icon: Icon }) => {
                  const active = isActive(pathname, href);
                  return <Link key={href} href={href} className={`app-nav-link${active ? ' active' : ''}`} aria-current={active ? 'page' : undefined}>
                    <Icon size={17} strokeWidth={1.85}/><span>{label}</span>
                  </Link>;
                })}
              </section>
            ))}
          </nav>
          <div className="app-sidebar-foot">
            <ShieldCheck size={16}/>
            <span><strong>Dados com contexto</strong><small>Fonte, data e cobertura identificadas</small></span>
          </div>
        </aside>
        <div className="app-frame-main">
          <header className="app-topbar">
            <div className="app-breadcrumb"><span>FORTALEZA DA SOLIDÃO</span><i>/</i>{labels[pathname] ?? 'MÓDULO'}</div>
            <div className="app-topbar-actions"><Link href="/investor" className="investor-entry-link"><BriefcaseBusiness size={15}/><span>Krypton Investor</span></Link><Link href="/login" className="investor-login-link">Entrar</Link><EyeComfortToggle/><div className="app-topbar-status"><i/> Dados de referência</div></div>
          </header>
          <div className="app-frame-content">{children}</div>
        </div>
      </div>
      <MobileNavigation pathname={pathname}/>
    </>
  );
}
