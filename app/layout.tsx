import type { Metadata } from 'next';
import './globals.css';
import { AppShell } from '@/components/app-shell';

export const metadata: Metadata = {
  title: 'Finance Intelligence | Inteligência financeira',
  description: 'Plataforma independente de inteligência financeira, análise de mercados e educação.',
  icons: { icon: '/brand-mark.webp', shortcut: '/brand-mark.webp', apple: '/brand-mark.webp' },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body><AppShell>{children}</AppShell></body></html>;
}
