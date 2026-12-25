import { QUESTION_MAX_LENGTH } from '@krikbuzz/shared';
import { BadgeCheck, CircleAlert, SendHorizontal, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { useLiveMatch } from '@/context/LiveMatchProvider';
import { useAssistantStore, type AssistantTurn } from '@/store/assistantStore';
import { cn } from '@/utils/cn';

const SUGGESTIONS = [
  'Who is the top scorer?',
  'How many wickets have fallen?',
  'What is the current run rate?',
  'How many runs are required?',
  'Who is the current bowler?',
];

const TypingIndicator = () => (
  <span role="status" className="flex h-6 items-center gap-1.5">
    <span className="sr-only">Krik AI is checking the scorecard</span>
    {[0, 150, 300].map((delay) => <span key={delay} aria-hidden className="size-2 animate-bounce rounded-full bg-pitch" style={{ animationDelay: `${delay}ms` }} />)}
  </span>
);

function Turn({ turn, onRetry }: { turn: AssistantTurn; onRetry: () => void }) {
  return (
    <li className="space-y-3">
      <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-pitch px-4 py-2.5 text-[0.9375rem] font-medium wrap-anywhere text-night">{turn.question}</p>
      <div className={cn('w-fit max-w-[90%] rounded-2xl rounded-bl-md bg-raised px-4 py-3 text-[0.9375rem] leading-relaxed', turn.status === 'failed' && 'ring-1 ring-danger/60')}>
        {turn.status === 'thinking' ? <TypingIndicator /> : <p>{turn.text}</p>}
        {turn.isGrounded && <p className="mt-2 flex items-center gap-1.5 text-xs text-muted"><BadgeCheck className="size-3.5 text-pitch" aria-hidden />Checked against the ball-by-ball record</p>}
        {turn.status === 'failed' && <button type="button" onClick={onRetry} className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-danger"><CircleAlert className="size-4" aria-hidden />Ask again</button>}
      </div>
    </li>
  );
}

export function KrikAiPanel({ className }: { className?: string }) {
  const { matchId } = useLiveMatch();
  const { turns, ask } = useAssistantStore();
  const [question, setQuestion] = useState('');
  const log = useRef<HTMLDivElement>(null);
  const isThinking = turns.at(-1)?.status === 'thinking';

  useEffect(() => {
    if (log.current && turns.length > 0) log.current.scrollTop = log.current.scrollHeight;
  }, [turns]);

  const submit = (text: string) => {
    if (text.trim().length < 2 || isThinking) return;
    setQuestion('');
    void ask(matchId, text.trim());
  };

  return (
    <Card title="Krik AI" className={cn('flex h-[calc(100dvh-21.5rem)] min-h-96 md:h-[36rem] flex-col', className)} bodyClassName="flex min-h-0 flex-1 flex-col"
      action={<Sparkles className="size-5 text-lime" aria-hidden />}>
      <div ref={log} role="log" aria-label="Conversation with Krik AI" tabIndex={0} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5">
        {turns.length === 0 ? (
          <div className="flex h-full flex-col justify-end">
            <p className="font-display text-xl font-semibold">Ask me about this match</p>
            <p className="mt-1.5 text-sm text-muted">Answers come from the recorded balls. If the data can't settle it, I'll say so.</p>
          </div>
        ) : <ul className="space-y-6">{turns.map((turn) => <Turn key={turn.id} turn={turn} onRetry={() => submit(turn.question)} />)}</ul>}
      </div>
      <div className="border-t border-line/60 bg-stand p-3 sm:p-4">
        <ul aria-label="Suggested questions" className={cn('mb-3 flex gap-2', turns.length === 0 ? 'flex-wrap' : 'overflow-x-auto pb-1')}>
          {SUGGESTIONS.map((suggestion) => (
            <li key={suggestion} className="shrink-0">
              <button type="button" disabled={isThinking} onClick={() => submit(suggestion)}
                className="rounded-full border border-line bg-raised px-3.5 py-2 text-sm transition-colors hover:border-pitch disabled:opacity-50">{suggestion}</button>
            </li>
          ))}
        </ul>
        <form className="flex gap-2" onSubmit={(event: FormEvent) => { event.preventDefault(); submit(question); }}>
          <input value={question} maxLength={QUESTION_MAX_LENGTH} autoComplete="off" enterKeyHint="send" aria-label="Your question" placeholder="Ask about the match"
            onChange={(event) => setQuestion(event.target.value)}
            className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-night/60 px-4 text-base placeholder:text-muted/70" />
          <Button type="submit" size="icon" aria-label="Ask question" disabled={question.trim().length < 2 || isThinking}><SendHorizontal className="size-5" aria-hidden /></Button>
        </form>
      </div>
    </Card>
  );
}
