import { cn } from '@/lib/utils';

interface LogoProps {
  className?: string;
  showWordmark?: boolean;
}

export function Logo({ className, showWordmark = true }: LogoProps) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <div className="relative h-8 w-8 overflow-hidden rounded-lg bg-gradient-to-br from-primary via-primary to-primary/70 shadow-lg shadow-primary/30">
        <div className="absolute inset-0 flex items-center justify-center">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="h-5 w-5 text-primary-foreground"
            aria-hidden
          >
            <path
              d="M5 19V5h6a4 4 0 0 1 4 4 4 4 0 0 1-4 4H7"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M11 13l5 6"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
        </div>
        <div className="absolute inset-x-0 -bottom-2 h-4 bg-white/20 blur-md" />
      </div>
      {showWordmark && (
        <div className="flex flex-col leading-tight">
          <span className="text-sm font-semibold tracking-tight text-foreground">
            FinBridge
          </span>
          <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            AI Accounting
          </span>
        </div>
      )}
    </div>
  );
}
