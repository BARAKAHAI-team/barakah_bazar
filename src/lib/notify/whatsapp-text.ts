// Remove promotional tags after a sentence. Keep inline names without the
// hash marker, preserving numeric references, order IDs and URL fragments.
export function cleanWhatsAppText(text: string): string {
  return text
    .replace(/([.!?])(?:\s+#[\p{L}_][\p{L}\p{M}\p{N}_]*)+\s*$/gu, '$1')
    .replace(/^[ \t]*#{1,6}[ \t]+/gm, '')
    .replace(/(^|[\s(])#+(?!BZ-\d)(?=[\p{L}_])/gu, '$1')
    .trim();
}
