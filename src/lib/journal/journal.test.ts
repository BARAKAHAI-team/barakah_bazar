import { afterEach, describe, expect, it, vi } from 'vitest';
import sharp from 'sharp';
import { issueJournalProof, journalIdentity, proofLifetime } from './session-proof';
import { comment, filters, parseStory, validatePost } from './validation';
import { slugify } from './format';
import { preparePhoto } from './image';

const paragraph = { type: 'paragraph', content: [{ type: 'text', text: 'A note from Kerala.' }] };
const doc = (...content: object[]) => ({ type: 'doc', content });
const draft = {
  title: 'From Kerala',
  slug: 'from-kerala',
  author: 'Barakah Bazaar',
  kind: 'blog',
  status: 'draft',
  category_id: null,
  tag_ids: [],
  body: doc({ type: 'paragraph' }),
  excerpt: '',
  cover_url: null,
  cover_alt: '',
  cover_caption: '',
  cover_focus: 'center',
  featured: false,
  comments_enabled: true,
  seo_title: '',
  seo_description: '',
  publish_at: null,
};
const article = {
  ...draft,
  status: 'published',
  excerpt: 'Our latest harvest',
  body: doc(paragraph),
  category_id: '7fbade0b-4dab-4fa3-a828-20c45b56cbed',
};
const photo = {
  type: 'image',
  attrs: {
    src: 'https://res.cloudinary.com/test/image/upload/v1/barakah_journal/7fbade0b-4dab-4fa3-a828-20c45b56cbed.webp',
    alt: 'Coconut oil',
  },
};

describe('Journal authoring', () => {
  it('allows a minimal draft but requires a complete live story', () => {
    expect(validatePost(draft).minutes).toBe(1);
    expect(() => validatePost({ ...draft, status: 'published' })).toThrow(/category/);
    expect(validatePost(article).title).toBe(article.title);
  });
  it('only accepts future schedules', () => {
    const scheduled = { ...article, status: 'scheduled' };
    expect(() => validatePost(scheduled)).toThrow(/future/);
    expect(() => validatePost({ ...scheduled, publish_at: '2001-01-01T10:30:00+05:30' })).toThrow(/future/);
    expect(
      validatePost({ ...scheduled, publish_at: new Date(Date.now() + 60000).toISOString() }).status,
    ).toBe('scheduled');
  });
  it('uses stable, bounded slugs and rejects ambiguous URL values', () => {
    expect(slugify('  Kerala’s  Coconut Oil! ')).toBe('kerala-s-coconut-oil');
    expect(slugify('B'.repeat(150))).toHaveLength(120);
    expect(() => validatePost({ ...draft, slug: '../other' })).toThrow();
  });
  it('collects distinct cover and inline URLs and enforces alternative text', () => {
    const withPhotos = { ...article, body: doc(paragraph, photo, photo), cover_url: photo.attrs.src };
    expect(() => validatePost(withPhotos)).toThrow(/alternative text/);
    expect(validatePost({ ...withPhotos, cover_alt: 'Cover' }).media_urls).toEqual([photo.attrs.src]);
    expect(() => parseStory(doc({ ...photo, attrs: { ...photo.attrs, alt: ' ' } }))).toThrow();
  });
  it('rejects raw HTML nodes, executable links and excessive nesting', () => {
    expect(() => parseStory(doc({ type: 'html', text: '<strong>Not a node</strong>' }))).toThrow();
    const badLink = { type: 'link', attrs: { href: 'javascript:example()' } };
    expect(() =>
      parseStory(doc({ type: 'paragraph', content: [{ type: 'text', text: 'x', marks: [badLink] }] })),
    ).toThrow();
    let node: object = paragraph;
    for (let i = 0; i < 12; i++) node = { type: 'blockquote', content: [node] };
    expect(() => parseStory(doc(node))).toThrow(/Simplify/);
  });
  it('limits the actual number of photos even when a URL is repeated', () => {
    expect(() => parseStory(doc(...Array(31).fill(photo)))).toThrow(/30 images/);
  });
  it('prevents actor injection, self-approval, oversize messages and unbounded pagination', () => {
    const valid = { name: 'A reader', message: 'Thank you' };
    expect(comment.parse(valid)).toEqual(valid);
    expect(comment.safeParse({ ...valid, status: 'approved' }).success).toBe(false);
    expect(comment.safeParse({ ...valid, message: 'x'.repeat(2001) }).success).toBe(false);
    expect(filters.safeParse({ actor: 'admin' }).success).toBe(false);
    expect(filters.safeParse({ limit: 5000 }).success).toBe(false);
  });
  it('never accepts embedded bytes in cover or article image fields', () => {
    for (const src of [
      'data:image/png;base64,AAAA',
      'blob:https://example.com/temp',
      'https://example.org/oil.webp',
    ]) {
      expect(() => validatePost({ ...article, cover_url: src, cover_alt: 'Cover' })).toThrow();
      expect(() => parseStory(doc({ ...photo, attrs: { ...photo.attrs, src } }))).toThrow();
    }
  });
});

describe('Journal session proof', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });
  const user = { userId: 'reader-id', phone: '+910000000000', role: 'customer' };
  it('binds the server-issued identity, keeps profile edits valid, and expires', () => {
    vi.stubEnv('OTP_HMAC_SECRET', 'unit-test-journal-secret');
    const proof = issueJournalProof(user, 1000)!;
    const session = JSON.stringify({ ...user, name: 'New name' });
    expect(journalIdentity(session, proof, 2000)).toEqual(user);
    expect(journalIdentity(session, proof, 1000 + proofLifetime * 1000)).toBeNull();
    for (const change of [{ role: 'admin' }, { userId: 'other' }, { phone: '+911111111111' }])
      expect(journalIdentity(JSON.stringify({ ...user, ...change }), proof, 2000)).toBeNull();
    expect(journalIdentity(session, proof + 'x', 2000)).toBeNull();
    expect(journalIdentity(session, undefined, 2000)).toBeNull();
  });
  it('never issues a proof without a server secret', () => {
    vi.stubEnv('OTP_HMAC_SECRET', '');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '');
    expect(issueJournalProof(user)).toBeNull();
  });
});

describe('Journal image processing', () => {
  it('normalizes a real photo, caps dimensions and strips metadata', async () => {
    const input = await sharp({ create: { width: 2600, height: 1300, channels: 3, background: '#0f3e2e' } })
      .withMetadata()
      .png()
      .toBuffer();
    const result = await preparePhoto(new File([new Uint8Array(input)], 'photo.png', { type: 'image/png' }));
    const metadata = await sharp(result.data).metadata();
    expect(metadata).toMatchObject({ format: 'webp', width: 2400, height: 1200 });
    expect(metadata.exif).toBeUndefined();
  });
  it('rejects invalid content even with an image MIME type, oversized files and SVG', async () => {
    for (const value of [
      'bad bytes',
      '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"/>',
      new Uint8Array(4194305),
    ]) {
      await expect(preparePhoto(new File([value], 'photo.jpg', { type: 'image/jpeg' }))).rejects.toThrow();
    }
  });
});
