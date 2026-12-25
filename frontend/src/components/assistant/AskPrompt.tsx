import { ArrowUpRight, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router';
import { useLiveMatch } from '@/context/LiveMatchProvider';
import { useAssistantStore } from '@/store/assistantStore';
import { SUGGESTIONS } from './suggestions';

/** Home page invitation to Krik AI: picking a question asks it and opens the conversation. */
export function AskPrompt() {
  const { matchId } = useLiveMatch();
  const ask = useAssistantStore((store) => store.ask);
  const navigate = useNavigate();
  const open = (question: string) => {
    void ask(matchId, question);
    void navigate('/krik-ai');
  };
  return (
    <section aria-label="Ask Krik AI" className="outfield rounded-card border border-line/70 p-4 shadow-card sm:p-5">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><Sparkles className="size-5 text-lime" aria-hidden />Ask Krik AI</h2>
      <p className="mt-1 text-sm text-ink/80">Answers from the balls actually bowled.</p>
      <ul className="mt-4 space-y-2">
        {SUGGESTIONS.slice(0, 3).map((question) => (
          <li key={question}>
            <button type="button" onClick={() => open(question)} className="group flex w-full items-center justify-between gap-3 rounded-xl bg-night/50 px-4 py-3 text-left text-sm font-medium transition-colors hover:bg-night">
              {question}<ArrowUpRight className="size-4 shrink-0 text-muted transition-colors group-hover:text-lime" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
