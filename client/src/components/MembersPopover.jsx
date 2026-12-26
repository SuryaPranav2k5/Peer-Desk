import { useState } from 'react';
import { Users } from 'lucide-react';

export default function MembersPopover({ members = [], createdById, currentUserId }) {
  const [open, setOpen] = useState(false);

  return (
    <span style={{ position: 'relative', display: 'inline-block' }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="View pod members"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 5,
          background: '#f1f5f9',
          border: '1px solid var(--border)',
          borderRadius: 999,
          padding: '2px 9px',
          font: 'inherit',
          fontSize: '0.8rem',
          color: 'var(--text)',
          cursor: 'pointer',
        }}
      >
        <Users size={12} />
        <span>
          {members.length} {members.length === 1 ? 'member' : 'members'}
        </span>
      </button>

      {open && (
        <div
          className="card"
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            left: 0,
            width: 290,
            maxWidth: '85vw',
            zIndex: 30,
            padding: 14,
            boxShadow: '0 12px 28px rgba(15, 23, 42, 0.14)',
          }}
        >
          <div className="space-between" style={{ marginBottom: 10 }}>
            <strong style={{ fontSize: '0.9rem' }}>Pod Members ({members.length})</strong>
            <button
              type="button"
              style={{
                border: 'none',
                background: 'none',
                cursor: 'pointer',
                fontSize: '0.8rem',
                color: 'var(--muted)',
              }}
              onClick={() => setOpen(false)}
            >
              Close
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 220, overflowY: 'auto' }}>
            {members.map((m) => {
              const id = String(m._id || m);
              const isOwner = id === String(createdById);
              const isMe = id === String(currentUserId);
              return (
                <div
                  key={id}
                  className="space-between"
                  style={{
                    paddingBottom: 6,
                    borderBottom: '1px solid #f1f5f9',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text)' }}>
                      {m.name || 'Member'}
                    </div>
                    {m.email && (
                      <div className="muted" style={{ fontSize: '0.76rem', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {m.email}
                      </div>
                    )}
                  </div>
                  <div className="row" style={{ gap: 4 }}>
                    {isOwner && <span className="badge">Owner</span>}
                    {isMe && <span className="badge">You</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </span>
  );
}
