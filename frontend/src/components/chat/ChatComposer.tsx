import { CHAT_MAX_LENGTH } from '@krikbuzz/shared';
import { SendHorizontal, ShieldAlert, Timer } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router';
import { Button, buttonStyles } from '@/components/ui/Button';
import { useLiveMatch } from '@/context/LiveMatchProvider';
import { useSendChat } from '@/hooks/useFanData';
import type { ApiError } from '@/services/api';
import { useAuthStore } from '@/store/authStore';
import { cn } from '@/utils/cn';
import { plural } from '@/utils/format';

const retryAfter = (error: ApiError): number => (error.details as { retryAfterSeconds?: number } | undefined)?.retryAfterSeconds ?? 10;

export function ChatComposer() {
  const { matchId } = useLiveMatch();
  const isLoggedIn = useAuthStore((auth) => auth.token !== null);
  const location = useLocation();
  const send = useSendChat(matchId);
  const [text, setText] = useState('');
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown === 0) return;
    const timer = window.setTimeout(() => setCooldown((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  if (!isLoggedIn) {
    return (
      <div className="flex items-center justify-between gap-3 border-t border-line/60 bg-stand p-4">
        <p className="text-sm text-muted">Log in to join the chat.</p>
        <Link to="/login" state={{ from: location.pathname }} className={buttonStyles('primary', 'sm')}>Log in</Link>
      </div>
    );
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const message = text.trim();
    if (!message || cooldown > 0 || send.isPending) return;
    send.mutate(message, {
      onSuccess: () => setText(''),
      onError: (error) => error.status === 429 && setCooldown(retryAfter(error)),
    });
  };

  const isBlocked = send.error?.status === 422;
  const notice = cooldown > 0 ? `Easy there. You can send again in ${plural(cooldown, 'second')}.` : send.error && send.error.status !== 429 ? send.error.message : null;
  const Icon = isBlocked ? ShieldAlert : Timer;
  const remaining = CHAT_MAX_LENGTH - text.length;

  return (
    <form onSubmit={submit} className="border-t border-line/60 bg-stand p-3 sm:p-4">
      <p role="alert" className={cn('flex items-center gap-2 text-sm', notice && 'mb-2.5', isBlocked ? 'text-danger' : 'text-lime')}>
        {notice && <><Icon className="size-4 shrink-0" aria-hidden />{notice}</>}
      </p>
      <div className="flex gap-2">
        <input
          value={text} maxLength={CHAT_MAX_LENGTH} autoComplete="off" enterKeyHint="send" aria-label="Your message" placeholder="Say something to the crowd"
          onChange={(event) => { setText(event.target.value); if (send.error) send.reset(); }}
          className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-night/60 px-4 text-base placeholder:text-muted/70"
        />
        <Button type="submit" size="icon" aria-label="Send message" isLoading={send.isPending} disabled={!text.trim() || cooldown > 0}>
          {!send.isPending && <SendHorizontal className="size-5" aria-hidden />}
        </Button>
      </div>
      {remaining <= 60 && <p className="mt-1.5 text-right text-xs text-muted tabular-nums">{plural(remaining, 'character')} left</p>}
    </form>
  );
}
