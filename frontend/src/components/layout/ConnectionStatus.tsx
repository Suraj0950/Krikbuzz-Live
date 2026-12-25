import { useMatchStore } from '@/store/matchStore';
import { cn } from '@/utils/cn';

const LABELS = { connecting: 'Connecting', live: 'Live', reconnecting: 'Reconnecting', offline: 'Offline' };

export function ConnectionStatus() {
  const connection = useMatchStore((store) => store.connection);
  const viewers = useMatchStore((store) => store.viewers);
  const isLive = connection === 'live';
  return (
    <div role="status" className="flex items-center gap-2 text-sm whitespace-nowrap text-muted" title={isLive ? 'Receiving every ball live' : 'Missed balls are replayed when the connection returns'}>
      <span aria-hidden className={cn('size-2 rounded-full', isLive ? 'animate-pulse-ring bg-lime' : connection === 'offline' ? 'bg-danger' : 'animate-pulse bg-muted')} />
      <span className={isLive ? 'text-ink' : undefined}>{LABELS[connection]}</span>
      {isLive && viewers > 0 && <span className="hidden sm:inline">{viewers.toLocaleString('en-IN')} watching</span>}
    </div>
  );
}
