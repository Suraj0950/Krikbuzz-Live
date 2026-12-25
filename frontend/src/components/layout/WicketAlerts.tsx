import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { queryKeys } from '@/constants/queryKeys';
import { api } from '@/services/api';
import { currentSubscription, disableWicketAlerts, enableWicketAlerts, isPushSupported } from '@/services/push';
import { showToast } from '@/store/toastStore';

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
    <Card title="Wicket alerts">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-sm text-sm text-muted">{isOn ? 'This device gets a notification for every wicket.' : 'Get a notification on this device when a wicket falls.'}</p>
        <Button variant={isOn ? 'secondary' : 'primary'} isLoading={isBusy} onClick={() => void toggle()}>{isOn ? 'Turn off' : 'Turn on'}</Button>
      </div>
    </Card>
  );
}
