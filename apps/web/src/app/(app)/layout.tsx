import { AuthGuard } from '@/components/auth/auth-guard';
import { Sidebar } from '@/components/app/sidebar';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      <div className="flex min-h-screen bg-background">
        <Sidebar />
        <main className="flex min-w-0 flex-1 flex-col">{children}</main>
      </div>
    </AuthGuard>
  );
}
