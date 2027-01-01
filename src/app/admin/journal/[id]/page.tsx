'use client';
import { notFound, useParams } from 'next/navigation';
import type { Article } from '@/lib/journal/types';
import { useAdmin } from '@/components/journal/admin/data';
import { Alert, Loading } from '@/components/journal/feedback';
import { EditorForm } from '@/components/journal/admin/editor';
export default function Page() {
  const { id } = useParams<{ id: string }>();
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)) notFound();
  return <EditArticle id={id} />;
}

function EditArticle({ id }: { id: string }) {
  const { data, error, isPending } = useAdmin<Article>('/posts/' + encodeURIComponent(id));
  if (isPending) return <Loading />;
  if (error) return <Alert message={error.message} />;
  return <EditorForm post={data} key={data.id} />;
}
