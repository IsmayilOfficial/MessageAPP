import React from 'react';
import { Conversation } from '../types/messages';

interface MessagesListViewProps {
  conversations: Conversation[];
  onSelectConversation: (conversationId: string) => void;
}

export const MessagesListView: React.FC<MessagesListViewProps> = ({
  conversations,
  onSelectConversation,
}) => {
  const emptyRowCount = 13;

  return (
    <div className="flex h-full flex-col bg-white">
      {/* iOS UINavigationBar */}
      <header className="flex h-11 shrink-0 items-center justify-center border-b border-[#C6C6C8] bg-[#F8F8F8] px-4">
        <h1 className="text-[17px] font-semibold tracking-[-0.01em] text-black">
          Messages
        </h1>
      </header>

      {/* UITableView (plain style) */}
      <div className="flex-1 overflow-y-auto bg-white">
        <ul className="divide-y-0">
          {conversations.map((conversation) => (
            <li key={conversation.id}>
              <button
                type="button"
                onClick={() => onSelectConversation(conversation.id)}
                className="flex h-11 w-full cursor-pointer items-center justify-between pl-4 pr-4 text-left transition-colors active:bg-[#E5E5EA] hover:bg-[#F9F9FB]"
              >
                <span className="text-[17px] font-normal text-black">
                  {conversation.contactName}
                </span>
                {/* UITableViewCell disclosureIndicator */}
                <svg
                  className="h-3.5 w-2 text-[#C7C7CC]"
                  viewBox="0 0 8 14"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M1 1L7 7L1 13"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
              <div className="ml-4 h-px bg-[#C6C6C8]" />
            </li>
          ))}

          {/* Classic iOS plain UITableView trailing separators */}
          {Array.from({ length: emptyRowCount }).map((_, idx) => (
            <li key={`empty-row-${idx}`} aria-hidden="true">
              <div className="h-11" />
              <div className="ml-4 h-px bg-[#C6C6C8]" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
