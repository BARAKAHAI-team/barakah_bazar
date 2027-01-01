import { cookies } from 'next/headers';
import { identity } from '@/lib/journal/http';
import { JournalWorkspace } from '@/components/journal/admin/workspace';
import { Reauthenticate } from '@/components/journal/reauth';
import '@/components/journal/journal.css';
import './admin.css';

export const metadata = { title: 'Journal management', robots: { index: false, follow: false } };

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = identity(await cookies());
  return (
    <div className="bb-journal journal-admin">
      {user?.role === 'admin' ? <JournalWorkspace>{children}</JournalWorkspace> : <Reauthenticate />}
    </div>
  );
}
