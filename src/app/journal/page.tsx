import Listing, { type Params } from '@/components/journal/listing';
type Props = { searchParams: Promise<Params> };
export async function generateMetadata({ searchParams }: Props) {
  const { kind, q } = await searchParams;
  return {
    title: kind === 'news' ? 'Industry News' : kind === 'blog' ? 'Blog' : 'The Barakah Journal',
    description: 'Stories from Barakah Bazaar on bridal wear, natural ingredients and Kerala coconut oil.',
    robots: q ? { index: false, follow: true } : undefined,
  };
}
export default async function Journal({ searchParams }: Props) {
  return <Listing params={await searchParams} />;
}
