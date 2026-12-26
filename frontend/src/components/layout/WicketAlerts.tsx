import { useQuery } from '@tanstack/react-query';
import { Bell, BellRing } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { queryKeys } from '@/constants/queryKeys';
import { api } from '@/services/api';
import { currentSubscription, disableWicketAlerts, enableWicketAlerts, isPushSupported } from '@/services/push';
import { showToast } from '@/store/toastStore';
import { cn } from '@/utils/cn';

/** Hidden when the browser or the server cannot send push notifications. */
export function WicketAlerts() {
  const { data } = useQuery({ queryKey: queryKeys.pushKey, queryFn: api.pushKey, enabled: isPushSupported(), staleTime: Infinity });
  const [isOn, setIsOn] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const publicKey = data?.publicKey;

  useEffect(() => {
    if (publicKey) void currentSubscription().then((subscription) => setIsOn(subscription !== null));
  }, [publicKey]);
  if (!publicKey) return null;
  const Icon = isOn ? BellRing : Bell;

  const toggle = async () => {
    setIsBusy(true);
    try {
      await (isOn ? disableWicketAlerts() : enableWicketAlerts(publicKey));
      setIsOn(!isOn);
    } catch (error) {
      showToast({ tone: 'error', title: 'Wicket alerts not changed', detail: error instanceof Error ? error.message : undefined });
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <section aria-label="Wicket alerts" className="flex flex-wrap items-center gap-4 rounded-card glass p-5 sm:px-6">
      <span className={cn('grid size-12 shrink-0 place-items-center rounded-2xl transition-colors', isOn ? 'bg-lime text-night' : 'bg-white/8 text-lime')}><Icon className="size-5" aria-hidden /></span>
      <div className="min-w-0 flex-1">
        <h2 className="font-semibold sm:text-[1.0625rem]">Wicket alerts</h2>
        <p className="text-sm text-muted">{isOn ? 'This device gets a notification for every wicket.' : 'Get a notification on this device when a wicket falls.'}</p>
      </div>
      <Button variant={isOn ? 'secondary' : 'primary'} isLoading={isBusy} onClick={() => void toggle()} className="max-sm:w-full">{isOn ? 'Turn off' : 'Turn on'}</Button>
    </section>
  );
}
