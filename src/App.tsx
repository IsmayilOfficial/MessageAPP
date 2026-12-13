import { FormEvent, KeyboardEvent, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { currentUser, initialConversations } from './data/initialMessages';
import { ChatMessage, Conversation } from './types/messages';

const STORAGE_KEY = 'mymessages.conversations.v1';
const THEME_KEY = 'mymessages.theme.v1';

function readConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return initialConversations;
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as Conversation[];
  } catch {
    // Invalid or unavailable browser storage falls back to the bundled demo data.
  }
  return initialConversations;
}

function readTheme(): 'light' | 'dark' {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('');
}

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(date);
}

function formatListTime(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const today = new Date();
  return date.toDateString() === today.toDateString()
    ? formatTime(value)
    : new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(date);
}

function Icon({ name, size = 18 }: { name: 'search' | 'plus' | 'moon' | 'sun' | 'send' | 'smile' | 'paperclip' | 'more' | 'back' | 'message' | 'chevron'; size?: number }) {
  const paths: Record<string, ReactNode> = {
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    moon: <path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z" />,
    sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></>,
    send: <><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></>,
    smile: <><circle cx="12" cy="12" r="9" /><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01" /></>,
    paperclip: <path d="m21.4 11.1-8.5 8.5a5.5 5.5 0 0 1-7.8-7.8l9.2-9.2a3.7 3.7 0 0 1 5.2 5.2l-9.2 9.2a1.8 1.8 0 0 1-2.6-2.6l8.5-8.5" />,
    more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
    back: <path d="m15 18-6-6 6-6" />,
    message: <><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function Avatar({ name, large = false }: { name: string; large?: boolean }) {
  return <div className={large ? 'avatar avatar-large' : 'avatar'} aria-label={name}>{initials(name) || '?'}</div>;
}

export function App() {
  const [conversations, setConversations] = useState<Conversation[]>(readConversations);
  const [activeId, setActiveId] = useState<string | null>(conversations[0]?.id ?? null);
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [theme, setTheme] = useState<'light' | 'dark'>(readTheme);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations)); } catch { /* Storage is optional. */ }
  }, [conversations]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem(THEME_KEY, theme); } catch { /* Storage is optional. */ }
  }, [theme]);

  const activeConversation = conversations.find((item) => item.id === activeId) ?? null;
  const filteredConversations = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return conversations;
    return conversations.filter((conversation) =>
      conversation.contactName.toLowerCase().includes(normalized) ||
      conversation.messages.some((message) => message.text.toLowerCase().includes(normalized)),
    );
  }, [conversations, query]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeId, activeConversation?.messages.length]);

  const selectConversation = (id: string) => {
    setActiveId(id);
    setMobileChatOpen(true);
  };

  const sendMessage = (event?: FormEvent) => {
    event?.preventDefault();
    const text = draft.trim();
    if (!text || !activeId) return;
    const message: ChatMessage = {
      sender: currentUser,
      messageId: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      sentDate: new Date().toISOString(),
      text,
    };
    setConversations((items) => items.map((conversation) =>
      conversation.id === activeId
        ? { ...conversation, messages: [...conversation.messages, message] }
        : conversation,
    ));
    setDraft('');
    if (inputRef.current) inputRef.current.style.height = 'auto';
  };

  const handleComposerKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  };

  const createConversation = () => {
    const name = window.prompt('Contact name');
    const cleanName = name?.trim();
    if (!cleanName) return;
    const id = `contact-${Date.now()}`;
    const next: Conversation = { id, contactName: cleanName, title: cleanName, messages: [] };
    setConversations((items) => [next, ...items]);
    setActiveId(id);
    setMobileChatOpen(true);
    setQuery('');
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileChatOpen ? 'sidebar-hidden-mobile' : ''}`}>
        <div className="brand-row">
          <div className="brand-mark"><Icon name="message" size={21} /></div>
          <span className="brand-name">mellow<span>.</span></span>
          <button className="icon-button theme-toggle" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'} title="Toggle theme">
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          </button>
        </div>

        <button className="new-message-button" onClick={createConversation}><Icon name="plus" size={17} /> New message</button>

        <div className="sidebar-section-heading">
          <span>MESSAGES</span>
          <span className="conversation-count">{conversations.length}</span>
        </div>

        <label className="search-box">
          <Icon name="search" size={17} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search messages..." aria-label="Search messages" />
          {query && <button type="button" className="clear-search" onClick={() => setQuery('')} aria-label="Clear search">×</button>}
        </label>

        <div className="conversation-list">
          {filteredConversations.length ? filteredConversations.map((conversation, index) => {
            const lastMessage = conversation.messages[conversation.messages.length - 1];
            const selected = conversation.id === activeId;
            return (
              <button key={conversation.id} className={`conversation-item ${selected ? 'conversation-active' : ''}`} onClick={() => selectConversation(conversation.id)}>
                <Avatar name={conversation.contactName} />
                <span className="conversation-copy">
                  <span className="conversation-topline"><strong>{conversation.contactName}</strong><time>{formatListTime(lastMessage?.sentDate)}</time></span>
                  <span className="conversation-preview">{lastMessage?.text || 'Start a conversation'}</span>
                </span>
              </button>
            );
          }) : <div className="empty-search">No conversations found.</div>}
        </div>

        <div className="sidebar-footer">
          <Avatar name={currentUser.displayName} />
          <div className="profile-copy"><strong>{currentUser.displayName}</strong><span>Personal workspace</span></div>
          <span className="profile-status" title="Local demo"></span>
        </div>
      </aside>

      <main className={`chat-panel ${mobileChatOpen ? 'chat-mobile-active' : ''}`}>
        {activeConversation ? (
          <>
            <header className="chat-header">
              <button className="icon-button mobile-back" onClick={() => setMobileChatOpen(false)} aria-label="Back to conversations"><Icon name="back" /></button>
              <Avatar name={activeConversation.contactName} />
              <div className="chat-header-copy"><h1>{activeConversation.contactName}</h1><p><span className="status-dot"></span> Conversation</p></div>
              <div className="chat-header-actions">
                <span className="local-badge">LOCAL CHAT</span>
                <button className="icon-button" aria-label="More conversation options" title="More options"><Icon name="more" /></button>
              </div>
            </header>

            <section className="message-scroll" aria-label={`Messages with ${activeConversation.contactName}`}>
              <div className="conversation-intro">
                <Avatar name={activeConversation.contactName} large />
                <h2>{activeConversation.contactName}</h2>
                <p>This is the beginning of your conversation.</p>
              </div>

              {activeConversation.messages.length > 0 ? (
                <div className="message-list">
                  {activeConversation.messages.map((message, index) => {
                    const outgoing = message.sender.senderId === currentUser.senderId;
                    const previous = activeConversation.messages[index - 1];
                    const showSender = !previous || previous.sender.senderId !== message.sender.senderId;
                    return (
                      <div key={message.messageId} className={`message-row ${outgoing ? 'message-outgoing' : 'message-incoming'}`}>
                        {!outgoing && <div className="message-avatar-slot">{showSender && <Avatar name={activeConversation.contactName} />}</div>}
                        <div className="message-content">
                          <div className={`message-bubble ${outgoing ? 'bubble-outgoing' : 'bubble-incoming'}`}>{message.text}</div>
                          <time className="message-time">{formatTime(message.sentDate)}</time>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={endRef} />
                </div>
              ) : (
                <div className="empty-conversation"><div className="empty-icon"><Icon name="message" size={24} /></div><strong>Say hello</strong><span>Your messages will appear here.</span></div>
              )}
              <div ref={endRef} />
            </section>

            <form className="composer" onSubmit={sendMessage}>
              <div className="composer-box">
                <textarea ref={inputRef} rows={1} value={draft} onChange={(event) => {
                  setDraft(event.target.value);
                  event.target.style.height = 'auto';
                  event.target.style.height = `${Math.min(event.target.scrollHeight, 132)}px`;
                }} onKeyDown={handleComposerKeyDown} placeholder="Write a message..." aria-label="Write a message" />
                <div className="composer-bottom">
                  <span className="composer-hint">Enter to send · Shift + Enter for a new line</span>
                  <button className="send-button" type="submit" disabled={!draft.trim()} aria-label="Send message"><Icon name="send" size={16} /></button>
                </div>
              </div>
              <p className="privacy-note">Messages are stored locally in this browser.</p>
            </form>
          </>
        ) : (
          <div className="welcome-state"><div className="welcome-icon"><Icon name="message" size={30} /></div><h1>Your conversations, in one place.</h1><p>Select a conversation to pick up where you left off, or start a new one.</p><button className="new-message-button" onClick={createConversation}><Icon name="plus" size={17} /> New message</button></div>
        )}
      </main>
    </div>
  );
}

export default App;
