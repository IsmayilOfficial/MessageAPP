import { useEffect, useState } from 'react';
import { ChatView } from './components/ChatView';
import { MessagesListView } from './components/MessagesListView';
import { currentUser, initialConversations } from './data/initialMessages';
import { ChatMessage, Conversation } from './types/messages';

const STORAGE_KEY = 'mymessages.conversations.v1';

function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return initialConversations;
    const parsed = JSON.parse(raw) as Conversation[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {
    // Fallback to initial data if localStorage is unavailable or malformed
  }
  return initialConversations;
}

export function App() {
  const [conversations, setConversations] = useState<Conversation[]>(loadConversations);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    null,
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
    } catch {
      // Ignore storage quota errors
    }
  }, [conversations]);

  const activeConversation = conversations.find(
    (c) => c.id === activeConversationId,
  );

  const handleSendMessage = (text: string) => {
    if (!activeConversationId) return;

    const newMessage: ChatMessage = {
      sender: currentUser,
      messageId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      sentDate: new Date().toISOString(),
      text,
    };

    setConversations((prev) =>
      prev.map((conv) =>
        conv.id === activeConversationId
          ? { ...conv, messages: [...conv.messages, newMessage] }
          : conv,
      ),
    );
  };

  return (
    <div className="flex h-dvh w-full justify-center bg-[#F2F2F7]">
      <div className="h-full w-full max-w-[430px] overflow-hidden bg-white shadow-sm sm:border-x sm:border-[#D1D1D6]">
        {activeConversation ? (
          <ChatView
            title={activeConversation.title}
            messages={activeConversation.messages}
            currentUserId={currentUser.senderId}
            onBack={() => setActiveConversationId(null)}
            onSendMessage={handleSendMessage}
          />
        ) : (
          <MessagesListView
            conversations={conversations}
            onSelectConversation={setActiveConversationId}
          />
        )}
      </div>
    </div>
  );
}

export default App;
