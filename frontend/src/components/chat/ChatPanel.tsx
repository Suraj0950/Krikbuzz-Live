import type { ChatMessage } from '@krikbuzz/shared';
import { MessagesSquare } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { EmptyState, ErrorState, LoadingBlock } from '@/components/ui/states';
import { useLiveMatch } from '@/context/LiveMatchProvider';
import { useChat } from '@/hooks/useFanData';
import { errorMessage } from '@/services/api';
import { useAuthStore } from '@/store/authStore';
import { cn } from '@/utils/cn';
import { formatTime } from '@/utils/format';
import { ChatComposer } from './ChatComposer';

const NEAR_BOTTOM_PX = 120;

function Message({ message, isMine }: { message: ChatMessage; isMine: boolean }) {
  return (
    <li className="flex gap-3">
      <Avatar name={message.username} />
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2 text-sm">
          <span className="font-semibold">{message.username}</span>
          {message.role === 'admin' && <Badge tone="lime">Admin</Badge>}
          {isMine && <Badge tone="pitch">You</Badge>}
          <time dateTime={message.createdAt} className="text-xs text-muted">{formatTime(message.createdAt)}</time>
        </p>
        <p className="mt-0.5 text-[0.9375rem] leading-relaxed wrap-anywhere text-ink/90">{message.text}</p>
      </div>
    </li>
  );
}

export function ChatPanel({ className }: { className?: string }) {
  const { matchId } = useLiveMatch();
  const query = useChat(matchId);
  const userId = useAuthStore((auth) => auth.user?.id);
  const list = useRef<HTMLDivElement>(null);
  const hasScrolled = useRef(false);
  const lastMessage = query.data?.messages.at(-1);

  // Follow new messages unless the reader has scrolled up to read older ones.
  useEffect(() => {
    const element = list.current;
    if (!element || !lastMessage) return;
    const isNearBottom = element.scrollHeight - element.scrollTop - element.clientHeight < NEAR_BOTTOM_PX;
    if (!hasScrolled.current || isNearBottom || lastMessage.userId === userId) element.scrollTop = element.scrollHeight;
    hasScrolled.current = true;
  }, [lastMessage, userId]);

  return (
    <Card title="Fan chat" className={cn('flex h-[calc(100dvh-21.5rem)] min-h-96 md:h-[36rem] flex-col', className)} bodyClassName="flex min-h-0 flex-1 flex-col">
      <div ref={list} role="log" aria-label="Chat messages" tabIndex={0} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5">
        {query.isPending ? <LoadingBlock label="Loading chat" />
          : query.isError ? <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
          : query.data.messages.length === 0 ? <EmptyState icon={MessagesSquare} title="Start the conversation">Tell everyone what you think of the last over.</EmptyState>
          : <ul className="space-y-4">{query.data.messages.map((message) => <Message key={message.id} message={message} isMine={message.userId === userId} />)}</ul>}
      </div>
      <ChatComposer />
    </Card>
  );
}
