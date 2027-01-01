import '@/components/journal/journal.css';

export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className="bb-journal">{children}</div>;
}
