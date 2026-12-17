import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from './Icon';

interface Props { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }

/** A native <dialog>: focus is trapped inside and Escape closes it. */
export function Modal({ open, onClose, title, children, wide }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className={'modal' + (wide ? ' wide' : '')} onClose={onClose} aria-label={title}
      onClick={e => { if (e.target === ref.current) onClose(); }}>
      {open && (
        <div className="mbody">
          <div className="mhead">
            <h2>{title}</h2>
            <button className="ibtn" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
