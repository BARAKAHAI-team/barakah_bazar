'use client';
import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { QueryClientProvider, QueryClient } from '@tanstack/react-query';
import { BookOpen, Tags, MessagesSquare, ArrowUpRight } from 'lucide-react';

const tabs = [
  { url: '', title: 'Articles', Icon: BookOpen },
  { url: '/topics', title: 'Categories & tags', Icon: Tags },
  { url: '/comments', title: 'Comments', Icon: MessagesSquare },
];

export function JournalWorkspace({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [client] = useState(() => new QueryClient());
  const active = tabs.find((t) => '/admin/journal' + t.url === path) || tabs[0];
  return (
    <QueryClientProvider client={client}>
      <div className="journal-top">
        <span className="kicker">Barakah Journal</span>
        <Link className="text-link" target="_blank" rel="noopener" href="/journal">
          View journal <ArrowUpRight size={15} />
        </Link>
      </div>
      <nav aria-label="Journal management" className="journal-tabs">
        {tabs.map(({ url, title, Icon }) => (
          <Link
            href={'/admin/journal' + url}
            key={url}
            aria-current={active.url === url ? 'page' : undefined}
          >
            <Icon size={16} /> {title}
          </Link>
        ))}
      </nav>
      {children}
    </QueryClientProvider>
  );
}
