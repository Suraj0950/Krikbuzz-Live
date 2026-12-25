import { PREDICTION_BUCKETS, describeOver, legalBallsUntilLock, nextOpenOver, type PredictionBucket } from '@krikbuzz/shared';
import { Check, Flame, Gauge, Lock, Shield, Timer, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Badge } from '@/components/ui/Badge';
import { Button, buttonStyles } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LoadingBlock } from '@/components/ui/states';
import { useLiveMatch } from '@/context/LiveMatchProvider';
import { useMyPredictions, usePredict } from '@/hooks/useFanData';
import { errorMessage } from '@/services/api';
import { useAuthStore } from '@/store/authStore';
import { useMatchStore } from '@/store/matchStore';
import { showToast } from '@/store/toastStore';
import { cn } from '@/utils/cn';
import { plural } from '@/utils/format';

const BUCKETS: Record<PredictionBucket, { hint: string; icon: LucideIcon }> = {
  '0-5': { hint: 'Tight', icon: Shield },
  '6-10': { hint: 'Steady', icon: Gauge },
  '11+': { hint: 'Explosive', icon: Flame },
};

/** Predict the next over. Lock state comes from the live score, and the server has the final say. */
export function PredictionCard() {
  const { matchId } = useLiveMatch();
  const state = useMatchStore((store) => store.state);
  const isLoggedIn = useAuthStore((auth) => auth.token !== null);
  const location = useLocation();
  const mine = useMyPredictions(matchId);
  const predict = usePredict(matchId);
  const [choice, setChoice] = useState<{ key: string; bucket: PredictionBucket } | null>(null);
  if (!state) return <Card title="Predict the next over"><LoadingBlock label="Loading prediction" rows={2} /></Card>;

  const target = nextOpenOver(state);
  const key = `${target.innings}-${target.over}`;
  const ballsLeft = legalBallsUntilLock(state);
  const find = (innings: number, over: number) => mine.data?.predictions.find((item) => item.innings === innings && item.over === over);
  const submitted = find(target.innings, target.over);
  // A choice belongs to one over; when the next over opens, the old selection no longer applies.
  const selected = submitted?.bucket ?? (choice?.key === key ? choice.bucket : null);
  const innings = state.innings.at(-1);
  const isOverRunning = innings !== undefined && !innings.isComplete && innings.currentOver.deliveries > 0;
  const running = isOverRunning ? find(innings.innings, innings.currentOver.over) : undefined;

  const submit = () => {
    if (!selected) return;
    predict.mutate({ ...target, bucket: selected }, {
      onSuccess: () => showToast({ tone: 'success', title: 'Prediction locked in', detail: `${selected} runs in ${describeOver(target)}` }),
      onError: (error) => showToast({ tone: 'error', title: 'Prediction not accepted', detail: errorMessage(error) }),
    });
  };

  return (
    <Card title="Predict the next over" action={
      <Badge tone={ballsLeft <= 1 ? 'danger' : 'lime'}><Timer className="size-3.5" aria-hidden />{ballsLeft === 0 ? 'Locks next ball' : `Locks in ${plural(ballsLeft, 'ball')}`}</Badge>
    }>
      <p className="text-sm text-muted">Runs in <span className="font-semibold text-ink">{describeOver(target)}</span>, extras included.</p>
      <div role="radiogroup" aria-label="Runs in the next over" className="mt-4 grid grid-cols-3 gap-2.5">
        {PREDICTION_BUCKETS.map((bucket) => {
          const isSelected = selected === bucket;
          const { hint, icon: Icon } = BUCKETS[bucket];
          return (
            <button key={bucket} type="button" role="radio" aria-checked={isSelected} disabled={!isLoggedIn || submitted !== undefined || predict.isPending}
              onClick={() => setChoice({ key, bucket })}
              className={cn('relative rounded-2xl px-2 pt-4 pb-3.5 text-center transition disabled:cursor-not-allowed',
                isSelected ? 'bg-linear-to-br from-pitch to-lime text-night shadow-[0_12px_30px_-12px_var(--color-pitch)]' : 'bg-white/6 ring-1 ring-white/8 ring-inset', !isSelected && 'enabled:hover:-translate-y-0.5 enabled:hover:bg-white/12', !isSelected && submitted && 'opacity-45')}>
              {isSelected && <Check className="absolute top-2 right-2 size-4" strokeWidth={3} aria-hidden />}
              <Icon className={cn('mx-auto size-5', !isSelected && 'text-pitch')} aria-hidden />
              <span className="mt-1.5 block score-type text-3xl leading-none font-extrabold">{bucket}</span>
              <span className={cn('mt-1 block text-xs', isSelected ? 'font-semibold' : 'text-muted')}>{hint}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex min-h-11 flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">Exact 10 points, next range 3 points.</p>
        {!isLoggedIn ? <Link to="/login" state={{ from: location.pathname }} className={buttonStyles()}>Log in to predict</Link>
          : submitted ? <p className="flex items-center gap-2 text-sm font-semibold text-pitch"><Check className="size-4" aria-hidden />Submitted</p>
          : <Button disabled={!selected} isLoading={predict.isPending} onClick={submit}>Submit prediction</Button>}
      </div>

      {running && innings && (
        <p className="mt-4 flex items-center gap-2 rounded-2xl bg-white/6 px-4 py-3 text-sm">
          <Lock className="size-4 shrink-0 text-muted" aria-hidden />
          <span>Over {innings.currentOver.over + 1} is locked. You picked <strong>{running.bucket}</strong>, and it stands at <strong className="tabular-nums">{innings.currentOver.runs}</strong>.</span>
        </p>
      )}
    </Card>
  );
}
