export const MAX_FORBIDDEN_PATTERNS = 500;
export const MAX_PATTERN_LENGTH = 120;
export const MIN_KEYWORD_WARN_LENGTH = 3;

export const DEFAULT_FORBIDDEN_PATTERNS: readonly string[] = [
  'chatgpt',
  'chat.openai.com',
  'chatgpt.com',
  'openai.com',
  'claude.ai',
  'gemini.google.com',
  'deepseek',
];

export const DEFAULT_FILE_SHARE_DOMAINS: readonly string[] = [
  '0x0.st',
  '1fichier.com',
  'airdelivery.site',
  'api.tempfiles.download',
  'bashupload.com',
  'blaze.vercel.app',
  'bob.osau.re',
  'bowfile.com',
  'buttershare.com',
  'buzzheavier.com',
  'catbox.moe',
  'chidokun.github.io',
  'chunk.io',
  'd.tempfiles.download',
  'd.tmpfile.link',
  'd.uguu.se',
  'd1.tfdl.net',
  'd2.tfdl.net',
  'd3.tfdl.net',
  'd4.tfdl.net',
  'd5.tfdl.net',
  'd6.tfdl.net',
  'd7.tfdl.net',
  'd8.tfdl.net',
  'd9.tfdl.net',
  'd10.tfdl.net',
  'drop.chapril.org',
  'drop.lol',
  'dropmb.com',
  'dropmefiles.com',
  'dropnito.online',
  'easyfileupload.io',
  'easyupload.io',
  'fastupload.io',
  'fex.net',
  'file.io',
  'file.kiwi',
  'file.love',
  'file.lu',
  'file.pizza',
  'file.re',
  'file.tc',
  'filebin.net',
  'filedropper.com',
  'filemail.com',
  'filemirage.com',
  'filepost.io',
  'files.catbox.moe',
  'files.dp.ua',
  'files.fm',
  'files.vc',
  'filesend.jp',
  'filetransfer.io',
  'fileupload.ggc-project.de',
  'fileupload.net',
  'fromsmash.com',
  'fuckingfast.co',
  'ge.tt',
  'gigafile.nu',
  'gofile.in',
  'gofile.io',
  'instant.io',
  'jumbomail.me',
  'jumpshare.com',
  'justbeamit.com',
  'keep.sh',
  'krakenfiles.com',
  'limewire.com',
  'litterbox.catbox.moe',
  'lufi.ethibox.fr',
  'mailbigfile.com',
  'myairbridge.com',
  'nowtransfer.de',
  'oshi.at',
  'pairdrop.net',
  'perguth.de',
  'pillows.su',
  'pixeldrain.com',
  'pixeldrain.net',
  'pomf.lain.la',
  'pomf2.lain.la',
  'qu.ax',
  'ranoz.gg',
  'securasend.com',
  'sekky61.github.io',
  'send-anywhere.com',
  'send.22333.fun',
  'send.adminforge.de',
  'send.artemislena.eu',
  'send.aslaets.be',
  'send.aurorabilisim.com',
  'send.blablalinux.be',
  'send.canine.tools',
  'send.cm',
  'send.codespace.cz',
  'send.cyberjake.xyz',
  'send.hostnetwork.xyz',
  'send.internxt.com',
  'send.jeugdhulp.be',
  'send.mni.li',
  'send.monks.tools',
  'send.now',
  'send.skylerszijjarto.com',
  'send.tresorit.com',
  'send.turingpoint.de',
  'send.vis.ee',
  'send20.com',
  'sendbig.com',
  'sendfiles.dev',
  'sendfiles.in',
  'sendfiles.online',
  'sendgb.com',
  'sendspace.com',
  'sendthisfile.com',
  'share.riseup.net',
  'sharedrop.io',
  'snapdrop.net',
  'storage.to',
  'swisstransfer.com',
  'temp.sh',
  'tempfile.org',
  'tempfiles.download',
  'tfdl.net',
  'tmp.ninja',
  'tmpfile.link',
  'tmpfiles.org',
  'toffeeshare.com',
  'transfer.it',
  'transfer.pcloud.com',
  'transfer.sh',
  'transfer.zip',
  'transfernow.net',
  'transferxl.com',
  'ufile.io',
  'uguu.se',
  'up.uploadfiles.io',
  'upload.ee',
  'upload.nolog.cz',
  'uploadfiles.io',
  'uploadnow.io',
  'vikingfile.com',
  'we.tl',
  'web.localsend.org',
  'webwormhole.io',
  'wetransfer.com',
  'workupload.com',
  'wormhole.app',
  'x0.at',
  'yt2fb.in',
];

export const PRESET_SUGGESTIONS: ReadonlyArray<{ label: string; value: string }> = [
  { label: 'ChatGPT', value: 'chatgpt' },
  { label: 'Claude', value: 'claude.ai' },
  { label: 'Gemini', value: 'gemini.google.com' },
  { label: 'DeepSeek', value: 'deepseek' },
  { label: 'Canva', value: 'canva.com' },
  { label: 'Midjourney', value: 'midjourney.com' },
  { label: 'Perplexity', value: 'perplexity.ai' },
  { label: 'Copilot', value: 'copilot.microsoft.com' },
  { label: 'Ideogram', value: 'ideogram.ai' },
  { label: 'QuillBot', value: 'quillbot.com' },
  { label: 'v0', value: 'v0.dev' },
];

export interface IwanFeedConfig {
  enabled: boolean;
  sourceUrl: string;
  etag: string | null;
  lastSyncedAt: string | null;
  lastError: string | null;
  domainCount: number;
}

export interface IwanPolicyState {
  forbiddenPatterns: string[];
  feedDomains?: string[];
  feedConfig?: IwanFeedConfig;
  updatedAt: string;
}

export interface BlocklistParseResult {
  patterns: string[];
  overflowCount: number;
  tooLongItems: string[];
  shortKeywords: string[];
}

/** Normalizes a URL, wildcard domain, or keyword into the canonical pattern stored by IwanPolicyHub. */
export function normalizeBlocklistPattern(raw: string): string {
  let cleaned = raw.trim().toLowerCase();
  cleaned = cleaned.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '');
  cleaned = cleaned.split('/')[0].split('?')[0].split('#')[0].trim();
  // Strip wildcards like *.openai.com because agent DNS matching already covers subdomains.
  cleaned = cleaned.replace(/^\*+\./, '');
  cleaned = cleaned.replace(/^www\./i, '');
  cleaned = cleaned.replace(/\.+$/, '');
  cleaned = cleaned.replace(/:\d+$/, '');
  cleaned = cleaned.replace(/\.+$/, '').trim();
  return cleaned;
}

/** Parses newline-, comma-, or whitespace-separated entries and mirrors backend truncation limits. */
export function parseBlocklistInput(raw: string): BlocklistParseResult {
  const tokens = raw.split(/[\r\n,\s]+/).filter(Boolean);
  const seen = new Set<string>();
  const patterns: string[] = [];
  const tooLongItems: string[] = [];
  const shortKeywords: string[] = [];
  let overflowCount = 0;

  for (const token of tokens) {
    const normalized = normalizeBlocklistPattern(token);
    if (!normalized) continue;
    if (normalized.length > MAX_PATTERN_LENGTH) {
      tooLongItems.push(normalized);
      continue;
    }
    if (seen.has(normalized)) continue;
    seen.add(normalized);

    if (patterns.length >= MAX_FORBIDDEN_PATTERNS) {
      overflowCount++;
      continue;
    }

    patterns.push(normalized);
    if (!normalized.includes('.') && normalized.length < MIN_KEYWORD_WARN_LENGTH) {
      shortKeywords.push(normalized);
    }
  }

  return { patterns, overflowCount, tooLongItems, shortKeywords };
}

/** Distinguishes hostnames (matched against both DNS and window titles) from plain title keywords. */
export function classifyPattern(pattern: string): 'domain' | 'keyword' {
  return pattern.includes('.') ? 'domain' : 'keyword';
}

async function requestIwanPolicy(
  path: string,
  init: RequestInit,
  fallbackError: string,
): Promise<IwanPolicyState> {
  const res = await fetch(path, init);
  const text = await res.text();
  let json: { ok?: boolean; data?: IwanPolicyState; error?: string } | null = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  if (!res.ok || !json?.ok || !Array.isArray(json.data?.forbiddenPatterns)) {
    throw new Error(json?.error || `${fallbackError} (HTTP ${res.status})`);
  }

  return json.data;
}

/** Persists the updated manual blocklist to IwanPolicyHub and broadcasts to connected PC agents. */
export async function saveIwanPolicy(patterns: string[]): Promise<IwanPolicyState> {
  return requestIwanPolicy(
    '/api/iwan/policy',
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ forbiddenPatterns: patterns }),
    },
    'Gagal menyimpan daftar blokir',
  );
}

/** Triggers an immediate sync of the Nullgen AI blocklist feed in IwanPolicyHub. */
export async function syncNullgenFeed(): Promise<IwanPolicyState> {
  return requestIwanPolicy(
    '/api/iwan/policy/feed/sync',
    { method: 'POST' },
    'Gagal menyinkronkan feed Nullgen',
  );
}

/** Enables or disables automatic inclusion of the Nullgen AI blocklist feed. */
export async function setNullgenFeedEnabled(enabled: boolean): Promise<IwanPolicyState> {
  return requestIwanPolicy(
    '/api/iwan/policy/feed',
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled }),
    },
    'Gagal mengubah status feed Nullgen',
  );
}
