import { PollAttachment } from '../types/messages';

interface PollCardProps {
  poll: PollAttachment;
  selfSenderId: string;
  outgoing: boolean;
  onVote: (optionId: string) => void;
}

export function PollCard({ poll, selfSenderId, outgoing, onVote }: PollCardProps) {
  const totalVotes = poll.options.reduce((sum, opt) => sum + opt.voterIds.length, 0);
  const myVoteCount = poll.options.filter((opt) => opt.voterIds.includes(selfSenderId)).length;

  return (
    <div className={`poll-card ${outgoing ? 'poll-card-outgoing' : 'poll-card-incoming'}`} role="group" aria-label={`Poll: ${poll.question}`}>
      <div className="poll-question">{poll.question}</div>
      <div className="poll-meta">
        {poll.allowMultiple ? 'Multiple choices' : 'Single choice'} · {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
        {myVoteCount > 0 ? ' · Voted' : ''}
      </div>
      <div className="poll-options">
        {poll.options.map((option) => {
          const votes = option.voterIds.length;
          const percent = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
          const selected = option.voterIds.includes(selfSenderId);
          return (
            <button
              key={option.id}
              type="button"
              className={`poll-option ${selected ? 'poll-option-selected' : ''}`}
              aria-pressed={selected}
              onClick={(event) => {
                event.stopPropagation();
                onVote(option.id);
              }}
            >
              <span className="poll-option-fill" style={{ width: `${percent}%` }} aria-hidden="true" />
              <span className="poll-option-content">
                <span className="poll-option-label">
                  <span className={`poll-check ${selected ? 'poll-check-selected' : ''}`} aria-hidden="true">
                    {selected && (
                      <svg width={10} height={10} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 12.5 9.5 17 19 7.5" />
                      </svg>
                    )}
                  </span>
                  <span>{option.label}</span>
                </span>
                <span className="poll-option-stats">{votes > 0 ? `${percent}%` : '0%'}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
