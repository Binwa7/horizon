import { useEffect, useRef } from 'react';
import { create } from 'zustand';

/**
 * In-app replacement for window.confirm (which embedded/sandboxed views block).
 * `ask()` resolves with the value of the chosen option, or null if dismissed.
 */
export interface DialogOption<T extends string> {
  value: T;
  label: string;
  kind?: 'primary' | 'danger';
}

interface DialogRequest {
  title: string;
  message?: string;
  options: DialogOption<string>[];
  resolve: (v: string | null) => void;
}

const useDialogs = create<{ current: DialogRequest | null }>(() => ({ current: null }));

export function ask<T extends string>(title: string, message: string, options: DialogOption<T>[]): Promise<T | null> {
  return new Promise((resolve) => {
    useDialogs.getState().current?.resolve(null);
    useDialogs.setState({ current: { title, message, options, resolve: resolve as (v: string | null) => void } });
  });
}

export async function confirmDanger(title: string, message: string, label: string): Promise<boolean> {
  return (await ask(title, message, [{ value: 'yes', label, kind: 'danger' }])) === 'yes';
}

export function DialogHost() {
  const current = useDialogs((s) => s.current);
  const ref = useRef<HTMLDivElement>(null);
  const close = (v: string | null) => {
    current?.resolve(v);
    useDialogs.setState({ current: null });
  };
  useEffect(() => {
    if (!current) return;
    ref.current?.querySelector<HTMLButtonElement>('button')?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current]);
  if (!current) return null;
  return (
    <div className="modal-backdrop" onClick={() => close(null)}>
      <div ref={ref} className="modal card dialog" role="alertdialog" aria-modal="true" aria-label={current.title} onClick={(e) => e.stopPropagation()}>
        <h2>{current.title}</h2>
        {current.message && <p className="muted">{current.message}</p>}
        <div className="modal-actions">
          <button className="btn" onClick={() => close(null)}>
            Cancel
          </button>
          {current.options.map((o) => (
            <button key={o.value} className={`btn ${o.kind ?? ''}`} onClick={() => close(o.value)}>
              {o.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
