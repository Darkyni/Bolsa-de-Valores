import type { Metadata } from 'next';
import './globals.css';
import './design-system.css';
import './krypton-refresh.css';
import { AppShell } from '@/components/app-shell';

export const metadata: Metadata = {
  title: 'Fortaleza da Solidão | Krypton',
  description: 'Krypton — Fortaleza da Solidão. Central de inteligência financeira, análise de mercados e educação.',
  icons: { icon: '/krypton-crystal.webp', shortcut: '/krypton-crystal.webp', apple: '/krypton-crystal.webp' },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body><AppShell>{children}</AppShell></body></html>;
}
