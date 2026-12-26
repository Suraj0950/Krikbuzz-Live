import { QUESTION_MAX_LENGTH, formatOvers, getTeam } from '@krikbuzz/shared';
import { ArrowUp, BadgeCheck, CircleAlert, RotateCcw, WifiOff } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { LogoMark } from '@/components/layout/Logo';
import { Button, buttonStyles } from '@/components/ui/Button';
import { useLiveMatch } from '@/context/LiveMatchProvider';
import { useSmoothText } from '@/hooks/useSmoothText';
import { isBusy, useAssistantStore, type AssistantTurn } from '@/store/assistantStore';
import { useAuthStore } from '@/store/authStore';
import { useMatchStore } from '@/store/matchStore';
import { cn } from '@/utils/cn';
import { SUGGESTIONS } from './suggestions';

/** Krik AI is a cricket ball, and it spins while it works. */
const Ball = ({ isSpinning = false, className }: { isSpinning?: boolean; className: string }) => (
  <span aria-hidden className={cn('grid shrink-0 place-items-center rounded-full transition-shadow duration-500', isSpinning ? 'shadow-[0_0_24px_2px_rgb(0_214_143/0.55)]' : 'shadow-[0_0_16px_rgb(0_214_143/0.25)]', className)}>
    <LogoMark className={cn('size-full', isSpinning && 'animate-spin')} />
  </span>
);

/** The score that Krik AI's answers are based on. */
function ScorePill() {
  const innings = useMatchStore((store) => store.state?.innings.at(-1));
  if (!innings) return null;
  return (
    <p className="flex shrink-0 items-baseline gap-1.5 rounded-full bg-white/8 px-3 py-1.5 score-type text-sm font-semibold">
      {getTeam(innings.battingTeam).short}<span className="text-base font-extrabold">{innings.runs}/{innings.wickets}</span>
      <span className="font-medium text-muted">{formatOvers(innings.legalBalls)}</span>
    </p>
  );
}

function Answer({ turn, onRetry }: { turn: AssistantTurn; onRetry: () => void }) {
  const text = useSmoothText(turn.text, turn.status === 'answered');
  const isRevealing = turn.status === 'writing' || (turn.status === 'answered' && text.length < turn.text.length);
  if (turn.status === 'reading' || turn.status === 'thinking') {
    return <p role="status" className="w-fit shimmer-text py-1 text-[0.9375rem] font-medium">{turn.status === 'reading' ? 'Reading the scorecard' : 'Thinking it through'}</p>;
  }
  if (turn.status === 'failed') {
    return (
      <div className="w-fit rounded-2xl rounded-tl-md border border-danger/40 bg-danger/10 px-4 py-3 text-[0.9375rem] leading-relaxed">
        <p>{turn.text}</p>
        <button type="button" onClick={onRetry} className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-danger"><CircleAlert className="size-4" aria-hidden />Ask again</button>
      </div>
    );
  }
  return (
    <div className="py-1 text-[0.9375rem] leading-relaxed">
      <p className="whitespace-pre-line wrap-anywhere">
        {text}
        {isRevealing && <span aria-hidden className="ml-0.5 inline-block h-[1.1em] w-0.5 animate-pulse rounded-full bg-lime align-text-bottom" />}
      </p>
      {!isRevealing && (turn.basis || turn.isAiDown) && (
        <div className="mt-2 flex animate-rise flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          {turn.isAiDown && <p className="flex items-center gap-1.5"><WifiOff className="size-3.5 text-danger" aria-hidden />AI couldn't be reached for this one</p>}
          {turn.basis && <p className="flex items-center gap-1.5"><BadgeCheck className="size-3.5 text-pitch" aria-hidden />{turn.basis === 'checked' ? 'Figures checked against the scorecard' : 'Computed from the ball-by-ball record'}</p>}
        </div>
      )}
    </div>
  );
}

const Turn = ({ turn, onRetry }: { turn: AssistantTurn; onRetry: () => void }) => (
  <li className="space-y-4">
    <p className="ml-auto w-fit max-w-[85%] animate-rise rounded-3xl rounded-br-lg bg-linear-to-br from-pitch to-[#4be08a] px-4 py-2.5 text-[0.9375rem] font-medium wrap-anywhere text-night">{turn.question}</p>
    <div className="flex animate-rise items-start gap-3">
      <Ball isSpinning={isBusy(turn)} className="size-8" />
      <div className="min-w-0 flex-1"><Answer turn={turn} onRetry={onRetry} /></div>
    </div>
  </li>
);

const Welcome = ({ onAsk }: { onAsk: (question: string) => void }) => (
  <div className="flex min-h-full flex-col items-center justify-center py-2 text-center">
    <Ball className="mb-4 size-20 max-sm:hidden" />
    <p className="font-display text-2xl font-bold sm:text-3xl">Ask me about this match</p>
    <p className="mt-1.5 max-w-sm text-sm text-ink/75">I read the live scorecard before I answer.</p>
    <ul aria-label="Suggested questions" className="mt-4 grid w-full max-w-xl sm:mt-6 gap-2 sm:grid-cols-2">
      {SUGGESTIONS.map(({ question, icon: Icon }) => (
        <li key={question} className="max-sm:last:hidden sm:last:odd:col-span-2">
          <button type="button" onClick={() => onAsk(question)} className="group flex w-full items-center gap-3 rounded-2xl border border-white/8 bg-white/6 px-3.5 py-3 text-left text-sm font-medium transition-colors hover:border-pitch/60 hover:bg-white/10">
            <Icon className="size-4 shrink-0 text-lime" aria-hidden />{question}
          </button>
        </li>
      ))}
    </ul>
  </div>
);

export function KrikAiPanel({ className }: { className?: string }) {
  const { matchId } = useLiveMatch();
  const { turns, ask, reset } = useAssistantStore();
  const isLoggedIn = useAuthStore((auth) => auth.token !== null);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [question, setQuestion] = useState('');
  const log = useRef<HTMLDivElement>(null);
  const isWorking = isBusy(turns.at(-1));

  // The log is laid out bottom up: 0 is the newest message, and it stays in view as an answer grows.
  useEffect(() => {
    if (log.current) log.current.scrollTop = 0;
  }, [turns.length]);

  const submit = (text: string) => {
    if (!isLoggedIn) return void navigate('/login', { state: { from: pathname } });
    if (text.trim().length < 2 || isWorking) return;
    setQuestion('');
    void ask(matchId, text.trim());
  };

  return (
    <section aria-label="Krik AI" className={cn('flex h-[calc(100dvh-21.5rem)] min-h-[30rem] min-w-0 flex-col overflow-hidden rounded-card glass ai-glow! md:h-[40rem]', className)}>
      <header className="flex items-center gap-3 border-b border-white/8 px-4 py-3 sm:px-5">
        <Ball isSpinning={isWorking} className="size-9" />
        <h2 className="min-w-0 flex-1 text-lg font-semibold">Krik AI</h2>
        <ScorePill />
        {turns.length > 0 && !isWorking && (
          <button type="button" onClick={reset} aria-label="Start a new conversation" title="Start a new conversation" className="grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-white/8 hover:text-ink"><RotateCcw className="size-4" aria-hidden /></button>
        )}
      </header>

      <div ref={log} role="log" aria-label="Conversation with Krik AI" aria-busy={isWorking} tabIndex={0} className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto overscroll-contain p-4 sm:p-6">
        {turns.length === 0 ? <Welcome onAsk={submit} /> : (
          <ul className="mb-auto w-full space-y-7">{turns.map((turn) => <Turn key={turn.id} turn={turn} onRetry={() => submit(turn.question)} />)}</ul>
        )}
      </div>

      <div className="px-3 pb-3 sm:px-5 sm:pb-4">
        {turns.length > 0 && (
          <ul aria-label="Suggested questions" className="mb-3 flex gap-2 overflow-x-auto [scrollbar-width:none]">
            {SUGGESTIONS.map(({ question: suggestion }) => (
              <li key={suggestion} className="shrink-0">
                <button type="button" disabled={isWorking} onClick={() => submit(suggestion)}
                  className="rounded-full border border-white/12 bg-white/6 px-3.5 py-1.5 text-sm transition-colors hover:border-pitch disabled:opacity-50">{suggestion}</button>
              </li>
            ))}
          </ul>
        )}
        {isLoggedIn ? <form onSubmit={(event: FormEvent) => { event.preventDefault(); submit(question); }}
          className="flex items-center gap-2 rounded-full border border-white/14 bg-night/60 p-1.5 pl-5 transition-[border-color,box-shadow] focus-within:border-pitch focus-within:shadow-[0_0_0_4px_rgb(0_214_143/0.16)]">
          <input value={question} maxLength={QUESTION_MAX_LENGTH} autoComplete="off" enterKeyHint="send" aria-label="Your question" placeholder="Ask anything about the match"
            onChange={(event) => setQuestion(event.target.value)}
            className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted/80" />
          <Button type="submit" size="icon" aria-label="Ask question" disabled={question.trim().length < 2 || isWorking}><ArrowUp className="size-5" aria-hidden /></Button>
        </form> : (
          <div className="flex items-center justify-between gap-3 rounded-full border border-white/14 bg-night/60 p-1.5 pl-5">
            <p className="text-sm text-ink/80">Log in to ask Krik AI.</p>
            <Link to="/login" state={{ from: pathname }} className={buttonStyles()}>Log in</Link>
          </div>
        )}
        <p className="mt-2 text-center text-xs text-muted">Krik AI can make mistakes. Trust the scorecard.</p>
      </div>
    </section>
  );
}
