'use client';

import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  eyebrow?: string;
};

export function DetailDrawer({ open, onClose, title, subtitle, children, eyebrow = 'DETALHES' }: Props) {
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;
  return createPortal(
    <div className="detail-drawer-root">
      <button type="button" className="detail-drawer-backdrop" onClick={onClose} aria-label="Fechar detalhes" />
      <aside className="detail-drawer" role="dialog" aria-modal="true" aria-label={title}>
        <header className="detail-drawer-header">
          <div><span>{eyebrow}</span><h2>{title}</h2>{subtitle ? <p>{subtitle}</p> : null}</div>
          <button type="button" onClick={onClose} aria-label="Fechar painel"><X size={19}/></button>
        </header>
        <div className="detail-drawer-body">{children}</div>
      </aside>
    </div>,
    document.body,
  );
}
