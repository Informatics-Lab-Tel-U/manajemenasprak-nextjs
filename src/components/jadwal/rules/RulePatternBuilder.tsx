'use client';

import { useMemo, useState } from 'react';
import { CheckCircle2, Plus, X, XCircle } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import type { LmsTitleMatchSpec } from '@/lib/fetchers/lmsAuditFetcher';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function compileClientTitleMatch(spec: LmsTitleMatchSpec): string {
  if (spec.mode === 'regex' && spec.regex) {
    return spec.regex.trim();
  }
  const cleanKeywords = (spec.keywords ?? []).map((k) => k.trim()).filter(Boolean);
  const kwGroup = cleanKeywords.length > 0
    ? `(?:${cleanKeywords.map(escapeRegex).join('|')})`
    : '(?:.+)';
  const modulToken = spec.bilingualModul ? 'Modul[e]?\\s*{modul}\\b' : 'Modul\\s*{modul}\\b';

  if (spec.requireGroupPrefix) {
    if (spec.bilingualModul) {
      return `^\\[{group}\\]\\s*(?:${kwGroup}\\s+${modulToken}|MODULE?\\s*{modul}\\s+${kwGroup})`;
    }
    return `^\\[{group}\\]\\s*${kwGroup}\\s+${modulToken}`;
  }
  if (spec.requireGroup) {
    return `${kwGroup}\\b.*${modulToken}.*(?:^|\\s|\\[){group}(?:\\]|\\s|$)`;
  }
  return `${kwGroup}\\b.*${modulToken}`;
}

function testPattern(pattern: string, title: string, modul: number): boolean {
  try {
    const rendered = pattern
      .replace(/\{modul\}/g, String(modul))
      .replace(/\{group\}/g, '[A-Z0-9-]+');
    return new RegExp(rendered, 'i').test(title);
  } catch {
    return false;
  }
}

interface RulePatternBuilderProps {
  value: LmsTitleMatchSpec;
  compiledPattern: string;
  modul: number;
  sampleTitles: string[];
  onChange: (next: LmsTitleMatchSpec, nextCompiled: string) => void;
}

export default function RulePatternBuilder({
  value,
  compiledPattern,
  modul,
  sampleTitles,
  onChange,
}: RulePatternBuilderProps) {
  const [keywordInput, setKeywordInput] = useState('');
  const [customTestTitle, setCustomTestTitle] = useState('');

  const updateSpec = (patch: Partial<LmsTitleMatchSpec>) => {
    const next: LmsTitleMatchSpec = { ...value, ...patch };
    const nextCompiled = compileClientTitleMatch(next);
    onChange(next, nextCompiled);
  };

  const addKeyword = () => {
    const kw = keywordInput.trim();
    if (!kw) return;
    const current = value.keywords ?? [];
    if (current.some((k) => k.toLowerCase() === kw.toLowerCase())) {
      setKeywordInput('');
      return;
    }
    updateSpec({ mode: 'keywords', keywords: [...current, kw] });
    setKeywordInput('');
  };

  const removeKeyword = (kw: string) => {
    updateSpec({
      mode: 'keywords',
      keywords: (value.keywords ?? []).filter((item) => item !== kw),
    });
  };

  const testTargets = useMemo(() => {
    const list = customTestTitle.trim() ? [customTestTitle.trim(), ...sampleTitles] : sampleTitles;
    return [...new Set(list)].slice(0, 6);
  }, [customTestTitle, sampleTitles]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <Label className="text-xs font-medium">Mode Pencocokan Judul</Label>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={value.mode === 'keywords' ? 'default' : 'outline'}
            className="h-7 text-xs"
            onClick={() => updateSpec({ mode: 'keywords' })}
          >
            Kata Kunci
          </Button>
          <Button
            type="button"
            size="sm"
            variant={value.mode === 'regex' ? 'default' : 'outline'}
            className="h-7 text-xs"
            onClick={() => updateSpec({ mode: 'regex', regex: compiledPattern })}
          >
            Regex
          </Button>
        </div>
      </div>

      {value.mode === 'keywords' ? (
        <div className="space-y-3">
          <div className="flex gap-2">
            <Input
              value={keywordInput}
              onChange={(e) => setKeywordInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addKeyword();
                }
              }}
              placeholder="Tambah kata kunci (mis. Preliminary Quiz)"
              className="text-xs"
            />
            <Button type="button" size="sm" variant="outline" onClick={addKeyword}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(value.keywords ?? []).length === 0 ? (
              <span className="text-xs text-muted-foreground">Belum ada kata kunci.</span>
            ) : (
              (value.keywords ?? []).map((kw) => (
                <Badge key={kw} variant="secondary" className="gap-1 pr-1">
                  <span>{kw}</span>
                  <button
                    type="button"
                    className="rounded-sm hover:text-destructive"
                    aria-label={`Hapus kata kunci ${kw}`}
                    onClick={() => removeKeyword(kw)}
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </Badge>
              ))
            )}
          </div>
          <div className="space-y-2 rounded-md border p-2.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="pattern-bilingual" className="text-xs font-normal">
                Dukung bahasa Inggris (Modul / Module)
              </Label>
              <Switch
                id="pattern-bilingual"
                checked={Boolean(value.bilingualModul)}
                onCheckedChange={(checked) => updateSpec({ bilingualModul: checked })}
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="pattern-group" className="text-xs font-normal">
                Wajib memuat nama kelas (`{'{group}'}`)
              </Label>
              <Switch
                id="pattern-group"
                checked={Boolean(value.requireGroup)}
                onCheckedChange={(checked) => updateSpec({ requireGroup: checked })}
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="pattern-prefix" className="text-xs font-normal">
                Harus diawali `[{'{group}'}]`
              </Label>
              <Switch
                id="pattern-prefix"
                checked={Boolean(value.requireGroupPrefix)}
                onCheckedChange={(checked) =>
                  updateSpec({
                    requireGroupPrefix: checked,
                    ...(checked ? { requireGroup: true } : {}),
                  })
                }
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <Label htmlFor="rule-title-pattern" className="text-sm font-medium">Regex mentah</Label>
          <Input
            id="rule-title-pattern"
            value={compiledPattern}
            onChange={(e) => onChange({ ...value, mode: 'regex', regex: e.target.value }, e.target.value)}
            className="font-mono text-xs"
          />
          <p className="text-xs text-muted-foreground">
            Variabel tersedia: {'{modul}'} dan {'{group}'}. Maksimal 250 karakter
          </p>
        </div>
      )}

      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Hasil regex</Label>
        <code className="block break-all rounded-md border bg-muted/40 px-3 py-2 font-mono text-xs">
          {compiledPattern || '-'}
        </code>
      </div>

      <div className="space-y-2 rounded-md border bg-muted/20 p-2.5">
        <Label htmlFor="pattern-live-test" className="text-xs font-medium">
          Tes Judul (Modul {modul})
        </Label>
        <Input
          id="pattern-live-test"
          value={customTestTitle}
          onChange={(e) => setCustomTestTitle(e.target.value)}
          placeholder="Tempel contoh judul aktivitas LMS..."
          className="h-8 text-xs"
        />
        {testTargets.length > 0 && (
          <ul className="space-y-1 pt-1">
            {testTargets.map((title) => {
              const matched = testPattern(compiledPattern, title, modul);
              return (
                <li key={title} className="flex items-start gap-1.5 text-xs">
                  {matched ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  ) : (
                    <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  )}
                  <span className={matched ? 'text-foreground' : 'text-muted-foreground'}>
                    {title}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
