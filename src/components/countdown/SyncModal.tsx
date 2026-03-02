'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Link2, Unlink, Copy, Check, Users } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { SyncGroup } from '@/lib/countdown-store';

interface SyncModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  syncGroup: SyncGroup | null;
  onCreateGroup: () => Promise<void>;
  onJoinGroup: (code: string) => Promise<void>;
  onLeaveGroup: () => void;
}

export function SyncModal({
  open,
  onOpenChange,
  syncGroup,
  onCreateGroup,
  onJoinGroup,
  onLeaveGroup,
}: SyncModalProps) {
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleCopyCode = async () => {
    if (syncGroup?.code) {
      await navigator.clipboard.writeText(syncGroup.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleJoin = async () => {
    if (!joinCode || joinCode.length !== 6) return;
    setIsLoading(true);
    try {
      await onJoinGroup(joinCode.toUpperCase());
      setJoinCode('');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreate = async () => {
    setIsLoading(true);
    try {
      await onCreateGroup();
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="w-5 h-5 text-primary" />
            Sync Across Devices
          </DialogTitle>
          <DialogDescription>
            Share countdowns between devices using a sync code
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 mt-4">
          {syncGroup ? (
            /* Currently Synced */
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              <div className="bg-primary/5 rounded-lg p-4 border border-primary/20">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-muted-foreground">Your sync code</span>
                  <Badge variant="secondary" className="bg-green-500/10 text-green-600 border-green-500/20">
                    <Link2 className="w-3 h-3 mr-1" />
                    Connected
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 font-mono text-2xl tracking-widest text-center py-2 bg-background rounded border">
                    {syncGroup.code}
                  </div>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={handleCopyCode}
                    className="shrink-0"
                  >
                    {copied ? (
                      <Check className="w-4 h-4 text-green-500" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground mt-2 text-center">
                  Enter this code on another device to sync countdowns
                </p>
              </div>

              <Button
                variant="outline"
                className="w-full text-destructive hover:text-destructive"
                onClick={() => {
                  onLeaveGroup();
                  onOpenChange(false);
                }}
              >
                <Unlink className="w-4 h-4 mr-2" />
                Leave Sync Group
              </Button>
            </motion.div>
          ) : (
            /* Not Synced */
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              {/* Create new sync group */}
              <div className="space-y-2">
                <Label>Create a new sync group</Label>
                <Button
                  onClick={handleCreate}
                  disabled={isLoading}
                  className="w-full"
                >
                  <Link2 className="w-4 h-4 mr-2" />
                  Create Sync Group
                </Button>
              </div>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-background px-2 text-muted-foreground">
                    or
                  </span>
                </div>
              </div>

              {/* Join existing sync group */}
              <div className="space-y-2">
                <Label htmlFor="joinCode">Join existing group</Label>
                <div className="flex gap-2">
                  <Input
                    id="joinCode"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="Enter 6-char code"
                    maxLength={6}
                    className="font-mono text-center tracking-widest uppercase"
                  />
                  <Button
                    onClick={handleJoin}
                    disabled={joinCode.length !== 6 || isLoading}
                  >
                    Join
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
