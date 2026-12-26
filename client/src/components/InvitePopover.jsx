import { useState } from 'react';
import { Check, RefreshCw, Share2, UserPlus } from 'lucide-react';
import InviteCodePill from './InviteCodePill';

export default function InvitePopover({ podName, code, isOwner, onRotate }) {
  const [open, setOpen] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [rotating, setRotating] = useState(false);

  if (!code) return null;

  const handleCopyMessage = async () => {
    const text = `Join my private PeerDesk pod "${podName}" using invite code: ${code}`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedMsg(true);
    setTimeout(() => setCopiedMsg(false), 1800);
  };

  const handleRotate = async () => {
    if (!onRotate) return;
    setRotating(true);
    try {
      await onRotate();
    } finally {
      setRotating(false);
    }
  };

  return (
    <div style={{ position: 'relative', display: 'inline-block' }}>
      <button
        type="button"
        className="btn btn-secondary"
        onClick={() => setOpen((v) => !v)}
      >
        <UserPlus size={15} />
        Invite Teammates
      </button>

      {open && (
        <div className="invite-popover card">
          <div className="space-between" style={{ marginBottom: 8 }}>
            <strong style={{ fontSize: '0.92rem' }}>Private Pod Invite</strong>
            <button
              type="button"
              className="btn-secondary"
              style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: '0.82rem' }}
              onClick={() => setOpen(false)}
            >
              Close
            </button>
          </div>

          <p className="muted" style={{ margin: '0 0 10px', fontSize: '0.82rem' }}>
            Share this code with teammates. When they submit it, you&apos;ll see their request here
            to approve.
          </p>

          <div className="row" style={{ marginBottom: 10 }}>
            <InviteCodePill code={code} />
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '4px 10px', fontSize: '0.78rem', borderRadius: 999 }}
              onClick={handleCopyMessage}
            >
              {copiedMsg ? (
                <>
                  <Check size={12} color="#10b981" /> Copied message!
                </>
              ) : (
                <>
                  <Share2 size={12} /> Copy invite message
                </>
              )}
            </button>
          </div>

          {isOwner && onRotate && (
            <div
              style={{
                borderTop: '1px solid var(--border)',
                paddingTop: 10,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <span className="muted" style={{ fontSize: '0.76rem' }}>
                Code leaked? Replace it (old code stops working).
              </span>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ padding: '4px 10px', fontSize: '0.78rem', whiteSpace: 'nowrap' }}
                onClick={handleRotate}
                disabled={rotating}
              >
                <RefreshCw size={12} /> {rotating ? 'Updating...' : 'New Code'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
