import { X } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { IconButton } from './icon-button';
import { useModal } from './use-modal';

export type DrawerProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
};

export function Drawer({ open, onClose, title, children }: DrawerProps) {
  const panelRef = useModal(open, onClose);
  const titleId = useId();
  if (!open) return null;
  return createPortal(
    <div
      data-testid="drawer-backdrop"
      className="fixed inset-0 z-50 flex justify-end overflow-hidden bg-ink/40"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="flex h-full w-full flex-col bg-surface pb-[env(safe-area-inset-bottom)] transition-transform duration-200 ease-out starting:translate-y-full motion-reduce:transition-none md:w-120 md:border-l md:border-line md:starting:translate-x-full md:starting:translate-y-0"
      >
        <header className="flex items-center justify-between gap-4 border-b border-line px-4 py-2 md:px-6">
          <h2 id={titleId} className="text-xl font-semibold">
            {title}
          </h2>
          <IconButton icon={X} label="Close" onClick={onClose} />
        </header>
        <div className="flex-1 overflow-y-auto p-4 md:p-6">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
