import { useState } from 'react';

const EMOJI_CATEGORIES = [
  {
    id: 'smileys',
    label: 'Faces',
    emojis: ['😀', '😄', '😊', '🥰', '😂', '🤣', '😉', '😌', '😍', '🤔', '😎', '🥳', '😅', '😮', '😢', '🙌', '🤗', '😴', '🤯', '😇'],
  },
  {
    id: 'gestures',
    label: 'Hands',
    emojis: ['👍', '👎', '👏', '🙏', '🤝', '✌️', '👌', '🤞', '💪', '👋', '🫡', '🫶', '❤️', '🧡', '💛', '💚', '💙', '💜', '✨', '🔥'],
  },
  {
    id: 'objects',
    label: 'Life',
    emojis: ['🎉', '🎈', '☕', '🍵', '🍕', '🌮', '🍰', '🎧', '📸', '💻', '📝', '📌', '📅', '⏰', '🚀', '💡', '🌟', '🌈', '🌿', '⚡'],
  },
] as const;

interface EmojiPickerPopoverProps {
  onSelect: (emoji: string) => void;
  onClose: () => void;
}

export function EmojiPickerPopover({ onSelect, onClose }: EmojiPickerPopoverProps) {
  const [activeCategoryId, setActiveCategoryId] = useState<(typeof EMOJI_CATEGORIES)[number]['id']>('smileys');
  const activeCategory = EMOJI_CATEGORIES.find((cat) => cat.id === activeCategoryId) ?? EMOJI_CATEGORIES[0];

  return (
    <div className="emoji-popover" role="dialog" aria-label="Emoji picker">
      <div className="emoji-popover-header">
        <div className="emoji-category-tabs" role="tablist" aria-label="Emoji categories">
          {EMOJI_CATEGORIES.map((category) => {
            const active = category.id === activeCategoryId;
            return (
              <button
                key={category.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`emoji-category-tab ${active ? 'emoji-category-tab-active' : ''}`}
                onClick={() => setActiveCategoryId(category.id)}
              >
                {category.label}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="icon-button emoji-close-btn"
          onClick={onClose}
          aria-label="Close emoji picker"
        >
          <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>
      <div className="emoji-grid" role="tabpanel" aria-label={activeCategory.label}>
        {activeCategory.emojis.map((emoji) => (
          <button
            key={emoji}
            type="button"
            className="emoji-cell"
            onClick={() => onSelect(emoji)}
            aria-label={`Insert ${emoji}`}
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}
