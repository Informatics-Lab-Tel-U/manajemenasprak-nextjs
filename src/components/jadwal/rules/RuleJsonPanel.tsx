'use client';

import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import JsonTreeEditor, { type JsonValue } from '@/components/jadwal/rules/JsonTreeEditor';

interface RuleJsonPanelProps {
  treeValue: JsonValue;
  rawDraft: string;
  parseError: string | null;
  onTreeChange: (next: JsonValue) => void;
  onRawChange: (text: string) => void;
}

export default function RuleJsonPanel({
  treeValue,
  rawDraft,
  parseError,
  onTreeChange,
  onRawChange,
}: RuleJsonPanelProps) {
  return (
    <div className="grid h-full min-h-0 grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="flex min-h-[280px] flex-col gap-2">
        <Label htmlFor="rule-json-editor" className="text-sm font-medium">
          Raw JSON
        </Label>
        <Textarea
          id="rule-json-editor"
          value={rawDraft}
          onChange={(e) => onRawChange(e.target.value)}
          className="min-h-[280px] flex-1 resize-none font-mono text-xs leading-relaxed"
          spellCheck={false}
        />
        {parseError && (
          <p role="alert" className="text-xs text-destructive">
            {parseError}
          </p>
        )}
      </div>

      <div className="flex min-h-[280px] flex-col gap-2 overflow-hidden">
        <Label className="text-sm font-medium">
          Visual tree
        </Label>
        <div className="min-h-[280px] flex-1 overflow-y-auto pr-1">
          <JsonTreeEditor
            value={treeValue}
            onChange={onTreeChange}
            rootLabel="Daftar aturan"
          />
        </div>
      </div>
    </div>
  );
}
