import { AnimatePresence, motion } from 'framer-motion';
import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';
import { useToastStore } from '@/store/toastStore';

const ICONS = { success: CircleCheck, info: Info, error: CircleAlert };
const COLORS = { success: 'text-pitch', info: 'text-innings-1', error: 'text-danger' };

export function Toaster() {
  const { toasts, dismiss } = useToastStore();
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-24 z-50 flex flex-col items-center gap-2 md:right-6 md:bottom-6 md:left-auto md:items-end">
      <AnimatePresence>
        {toasts.map(({ id, tone, title, detail }) => {
          const Icon = ICONS[tone];
          return (
            <motion.div key={id} layout initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-line bg-raised p-3.5 shadow-card">
              <Icon className={`mt-0.5 size-5 shrink-0 ${COLORS[tone]}`} aria-hidden />
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold">{title}</p>
                {detail && <p className="text-muted">{detail}</p>}
              </div>
              <button type="button" onClick={() => dismiss(id)} aria-label="Dismiss notification" className="rounded p-1 text-muted hover:text-ink"><X className="size-4" aria-hidden /></button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
