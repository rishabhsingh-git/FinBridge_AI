'use client';

import { Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { Logo } from '@/components/brand/logo';

interface LoginTransitionProps {
  message?: string;
}

export function LoginTransition({
  message = 'Signing you in…',
}: LoginTransitionProps) {
  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-md"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      aria-live="polite"
      aria-busy="true"
    >
      <motion.div
        className="flex flex-col items-center gap-5 rounded-2xl border border-border/60 bg-card/90 px-10 py-8 shadow-2xl shadow-primary/10"
        initial={{ scale: 0.92, opacity: 0, y: 8 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 380, damping: 28 }}
      >
        <Logo showWordmark={false} className="scale-125" />
        <div className="flex items-center gap-2 text-sm font-medium text-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          {message}
        </div>
        <div className="h-1 w-48 overflow-hidden rounded-full bg-muted">
          <motion.div
            className="h-full rounded-full bg-primary"
            initial={{ x: '-100%' }}
            animate={{ x: '100%' }}
            transition={{
              repeat: Infinity,
              duration: 1.1,
              ease: 'easeInOut',
            }}
            style={{ width: '40%' }}
          />
        </div>
      </motion.div>
    </motion.div>
  );
}
