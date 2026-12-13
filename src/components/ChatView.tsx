import React, { useEffect, useRef, useState } from 'react';
import { ChatMessage } from '../types/messages';

interface ChatViewProps {
  title: string;
  messages: ChatMessage[];
  currentUserId: string;
  onBack: () => void;
  onSendMessage: (text: string) => void;
}

const AvatarPlaceholder: React.FC = () => (
  <div
    className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full bg-[#8E8E93] text-[14px] font-medium text-white select-none"
    aria-hidden="true"
  >
    ?
  </div>
);

export const ChatView: React.FC<ChatViewProps> = ({
  title,
  messages,
  currentUserId,
  onBack,
  onSendMessage,
}) => {
  const [draft, setDraft] = useState('');
  const listEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const trimmed = draft.trim();
  const canSend = trimmed.length > 0;

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!canSend) return;
    onSendMessage(trimmed);
    setDraft('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="flex h-full flex-col bg-white">
      {/* iOS UINavigationBar with back button */}
      <header className="relative flex h-11 shrink-0 items-center justify-center border-b border-[#C6C6C8] bg-[#F8F8F8] px-2">
        <button
          type="button"
          onClick={onBack}
          className="absolute left-2 flex cursor-pointer items-center gap-1 py-1 pr-2 text-[17px] text-[#007AFF] active:opacity-60"
        >
          <svg
            className="h-5 w-3"
            viewBox="0 0 12 20"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M10.5 1.5L2 10L10.5 18.5"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>Messages</span>
        </button>

        <h1 className="text-[17px] font-semibold tracking-[-0.01em] text-black">
          {title}
        </h1>
      </header>

      {/* MessageKit MessagesCollectionView */}
      <main className="flex-1 overflow-y-auto bg-white px-2 py-2.5">
        <div className="flex flex-col gap-2">
          {messages.map((msg) => {
            const isOutgoing = msg.sender.senderId === currentUserId;
            return (
              <div
                key={msg.messageId}
                className={`flex items-end gap-1.5 ${
                  isOutgoing ? 'justify-end' : 'justify-start'
                }`}
              >
                {!isOutgoing && <AvatarPlaceholder />}

                <div
                  className={`max-w-[72%] rounded-[18px] px-3.5 py-2 text-[16px] leading-[1.3] break-words whitespace-pre-wrap ${
                    isOutgoing
                      ? 'bg-[#21C449] text-white'
                      : 'bg-[#E6E5EB] text-black'
                  }`}
                >
                  {msg.text}
                </div>

                {isOutgoing && <AvatarPlaceholder />}
              </div>
            );
          })}
          <div ref={listEndRef} />
        </div>
      </main>

      {/* InputBarAccessoryView / MessageInputBar */}
      <form
        onSubmit={handleSubmit}
        className="flex shrink-0 items-center gap-2 border-t border-[#D1D1D6] bg-white px-4 py-2"
      >
        <textarea
          rows={1}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Aa"
          aria-label="Message input"
          className="max-h-24 min-h-[28px] flex-1 resize-none bg-transparent py-1 text-[16px] leading-snug text-black placeholder-[#B8B8BD] focus:outline-none"
        />
        <button
          type="submit"
          disabled={!canSend}
          className={`shrink-0 px-1 py-1 text-[16px] font-semibold transition-colors ${
            canSend
              ? 'cursor-pointer text-[#007AFF] active:opacity-60'
              : 'cursor-default text-[#B8B8BD]'
          }`}
        >
          Send
        </button>
      </form>
    </div>
  );
};
