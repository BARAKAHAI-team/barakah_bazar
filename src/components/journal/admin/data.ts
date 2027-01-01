'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/journal/api';

type Change = { path: string; method: 'POST' | 'PUT' | 'PATCH' | 'DELETE'; data?: object };
const root = '/api/admin/journal';

export function useAdmin<T>(path: string) {
  return useQuery({
    queryKey: ['journal-admin', path],
    queryFn: () => api<T>(root + path),
    retry: false,
    // Keep the article version the editor opened, even after an inline topic creation.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    gcTime: 0,
  });
}

export function useChange() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: ({ method, path, data }: Change) =>
      api<{ id: string }>(root + path, { method, body: data ? JSON.stringify(data) : undefined }),
    onSuccess: (_, change) => {
      const topic = /^\/(categories|tags)/.test(change.path);
      void cache.invalidateQueries({
        queryKey: ['journal-admin'],
        predicate: ({ queryKey }) =>
          topic ? queryKey[1] === '/topics' : !String(queryKey[1]).startsWith('/posts/'),
      });
      if (change.path.startsWith('/posts/'))
        cache.removeQueries({ queryKey: ['journal-admin', change.path] });
    },
  });
}
