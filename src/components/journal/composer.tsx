'use client';
import { useState } from 'react';
import { api } from '@/lib/journal/api';
import { Input } from '@/components/ui/Input';
import { Button } from './button';
import { Alert } from './feedback';

export function Composer({ slug }: { slug: string }) {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  return (
    <form
      className="comment-form stack"
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy) return;
        const form = event.currentTarget;
        const body = JSON.stringify(Object.fromEntries(new FormData(form)));
        setBusy(true);
        setSent(false);
        setError('');
        try {
          await api('/api/journal/' + slug + '/comments', { method: 'POST', body });
          form.reset();
          setSent(true);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Could not send your comment.');
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        Public display name
        <Input name="name" maxLength={60} required disabled={busy} />
      </label>
      <label>
        Comment
        <textarea
          name="message"
          className="control"
          rows={4}
          maxLength={2000}
          required
          disabled={busy}
          placeholder="Share a question or something you’ve tried…"
        />
      </label>
      <Alert message={error} />
      {sent && (
        <p className="notice" role="status">
          Thanks. Your comment is waiting for approval.
        </p>
      )}
      <div className="join">
        <small>Comments are reviewed before publication.</small>
        <Button type="submit" disabled={busy}>
          {busy ? 'Posting…' : 'Post comment'}
        </Button>
      </div>
    </form>
  );
}
