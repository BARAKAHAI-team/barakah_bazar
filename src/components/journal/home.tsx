import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { journal } from '@/lib/journal/server';
import { Cards } from './cards';
import './journal.css';

export async function JournalHighlights() {
  // Keep the commerce homepage available during database setup and rollouts.
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.NEXT_PUBLIC_SUPABASE_URL) return null;
  const posts = await journal('list', { page: 1, limit: 3 }).catch(() => null);
  if (!posts?.items.length) return null;
  return (
    <section className="bb-journal home-journal" aria-label="Barakah Journal">
      <div className="shell">
        <div className="stories-top">
          <h2>
            From the <i>Journal</i>
          </h2>
          <Link className="text-link" href="/journal">
            All stories <ArrowRight size={15} />
          </Link>
        </div>
        <Cards stories={posts.items} />
      </div>
    </section>
  );
}
