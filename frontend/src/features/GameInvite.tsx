import { useState } from 'react';
import { Button } from '../components/ui/Button';
import { Copy, Check } from 'lucide-react';

interface GameInviteProps {
  roomId: string;
}

export default function GameInvite({ roomId }: GameInviteProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyUrl = async () => {
    const inviteUrl = `${window.location.origin}/arena?room=${roomId}`;
    
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (err) {
      console.error('Failed to copy invite URL: ', err);
    }
  };

  return (
    <div className="flex items-center gap-3 p-4 rounded-xl bg-slate-900 border border-slate-800 w-full">
      <div className="flex-1 overflow-hidden">
        <p className="text-[10px] font-mono uppercase text-slate-400">Secure Direct Link</p>
        <p className="text-xs font-mono text-emerald-400 truncate">
          {window.location.origin}/arena?room={roomId}
        </p>
      </div>
      <Button 
        size="sm" 
        variant={copied ? 'primary' : 'secondary'} 
        onClick={handleCopyUrl}
        className="flex items-center gap-1.5 shrink-0"
      >
        {copied ? (
          <>
            <Check size={14} className="text-white" />
            <span>Copied</span>
          </>
        ) : (
          <>
            <Copy size={14} />
            <span>Copy URL</span>
          </>
        )}
      </Button>
    </div>
  );
}