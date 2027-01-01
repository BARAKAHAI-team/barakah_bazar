'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from './button';

export function Reauthenticate() {
  const router = useRouter();
  const [error, setError] = useState(false);
  return (
    <div className="join">
      <p>
        {error
          ? 'Could not sign out. Try again.'
          : 'Sign in again to use the journal with your existing account.'}
      </p>
      <Button
        onClick={async () => {
          try {
            const response = await fetch('/api/auth/logout', { method: 'POST' });
            if (!response.ok) throw new Error();
            router.push(
              '/login?next=' + encodeURIComponent(location.pathname + location.search + location.hash),
            );
          } catch {
            setError(true);
          }
        }}
      >
        Sign out and sign back in
      </Button>
    </div>
  );
}
