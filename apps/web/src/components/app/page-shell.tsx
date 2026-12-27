import { Topbar } from '@/components/app/topbar';

interface PageShellProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export function PageShell({ title, subtitle, actions, children }: PageShellProps) {
  return (
    <>
      <Topbar title={title} subtitle={subtitle} actions={actions} />
      <div className="flex-1 overflow-y-auto scrollbar-thin">
        <div className="mx-auto w-full max-w-7xl space-y-6 px-6 py-6">
          {children}
        </div>
      </div>
    </>
  );
}
