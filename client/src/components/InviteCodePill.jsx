import { useState } from 'react';
import { Check, Copy, KeyRound } from 'lucide-react';

export default function InviteCodePill({ code }) {
  const [copied, setCopied] = useState(false);

  if (!code) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = code;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title="Click to copy invite code"
      className={`invite-pill ${copied ? 'copied' : ''}`}
    >
      <span className="invite-pill-label">
        <KeyRound size={12} />
        <code>{code}</code>
      </span>
      <span className="invite-pill-action">
        {copied ? (
          <>
            <Check size={12} />
            <span>Copied!</span>
          </>
        ) : (
          <>
            <Copy size={12} />
            <span>Copy</span>
          </>
        )}
      </span>
    </button>
  );
}
