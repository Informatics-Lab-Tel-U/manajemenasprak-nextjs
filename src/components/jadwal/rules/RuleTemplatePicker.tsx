'use client';

import { useState } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  saveCourseTemplateLink,
  type LmsAuditTemplateDto,
} from '@/lib/fetchers/lmsAuditFetcher';

interface RuleTemplatePickerProps {
  selectedMkId: string;
  templates: LmsAuditTemplateDto[];
  linkedTemplate: LmsAuditTemplateDto | null;
  onChanged: () => Promise<void>;
}

const NONE_VALUE = '__NONE__';

export default function RuleTemplatePicker({
  selectedMkId,
  templates,
  linkedTemplate,
  onChanged,
}: RuleTemplatePickerProps) {
  const [selectedId, setSelectedId] = useState<string>(linkedTemplate?.id ?? NONE_VALUE);
  const [saving, setSaving] = useState(false);

  const handleApply = async () => {
    if (!selectedMkId) return;
    setSaving(true);
    try {
      const templateId = selectedId === NONE_VALUE ? null : selectedId;
      const res = await saveCourseTemplateLink({
        id_mata_kuliah: selectedMkId,
        template_id: templateId,
      });
      if (!res.ok) {
        toast.error(res.error || 'Gagal memasang template.');
        return;
      }
      toast.success(
        templateId ? 'Template dipasang ke mata kuliah ini.' : 'Mata kuliah dikembalikan ke preset standar.',
      );
      await onChanged();
    } finally {
      setSaving(false);
    }
  };

  if (templates.length === 0) {
    return (
      <p className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">
        Belum ada template di database. Jalankan migration <code>20261222_lms_audit_templates.sql</code> untuk mengaktifkan template reusable.
      </p>
    );
  }

  const previewTemplate =
    templates.find((t) => t.id === selectedId) ?? null;

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="lms-template-select">Template Dasar Mata Kuliah</Label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Select value={selectedId} onValueChange={setSelectedId}>
            <SelectTrigger id="lms-template-select" className="w-full">
              <SelectValue placeholder="Pilih template" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE_VALUE}>Standar Global (Preset)</SelectItem>
              {templates.map((tpl) => (
                <SelectItem key={tpl.id} value={tpl.id}>
                  {tpl.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            size="sm"
            variant="outline"
            disabled={saving || selectedId === (linkedTemplate?.id ?? NONE_VALUE)}
            onClick={() => void handleApply()}
          >
            {saving ? 'Menyimpan...' : 'Terapkan'}
          </Button>
        </div>
      </div>

      {previewTemplate && (
        <div className="space-y-2 rounded-md border bg-muted/30 p-3 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-medium text-foreground">{previewTemplate.name}</span>
            <Badge variant="outline" className="font-mono text-[11px]">
              {previewTemplate.key}
            </Badge>
            {previewTemplate.is_system && (
              <Badge variant="secondary" className="text-[11px]">
                Bawaan
              </Badge>
            )}
          </div>
          {previewTemplate.description && (
            <p className="text-muted-foreground">{previewTemplate.description}</p>
          )}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {Object.entries(previewTemplate.config.rules ?? {}).map(([key, cfg]) => (
              <Badge
                key={key}
                variant={cfg?.is_active === false ? 'outline' : 'secondary'}
                className="text-[11px]"
              >
                {key}
                {cfg?.is_active === false ? ' (Nonaktif)' : ''}
              </Badge>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
