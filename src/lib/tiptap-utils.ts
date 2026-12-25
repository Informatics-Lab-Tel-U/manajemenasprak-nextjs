function sanitizeLinkHref(rawHref: string): string {
  const trimmed = rawHref.trim();
  if (!trimmed || trimmed === '#') return '#';
  if (trimmed.startsWith('//')) return '#';
  if (trimmed.startsWith('/')) return trimmed;
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return '#';
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('mailto:')
  ) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'mailto:') {
        return parsed.toString();
      }
      return '#';
    } catch {
      return '#';
    }
  }
  return `https://${trimmed}`;
}

export function normalizeTiptapContent(doc: any) {
  if (!doc || typeof doc !== 'object') return doc;

  const cloned = JSON.parse(JSON.stringify(doc));

  function traverse(node: any) {
    if (node.marks && Array.isArray(node.marks)) {
      node.marks.forEach((mark: any) => {
        if (mark.type === 'link') {
          if (!mark.attrs) mark.attrs = {};
          const rawHref = mark.attrs.href || (node.text ? node.text.trim() : '');
          mark.attrs.href = rawHref ? sanitizeLinkHref(rawHref) : '#';
        }
      });
    }

    if (node.content && Array.isArray(node.content)) {
      node.content.forEach(traverse);
    }
  }

  traverse(cloned);
  return cloned;
}
