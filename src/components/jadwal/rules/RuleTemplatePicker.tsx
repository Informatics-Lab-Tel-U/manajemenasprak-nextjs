'use client';

import { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  deleteLmsTemplate,
  saveCourseTemplateLinks,
  saveLmsTemplate,
  type LmsAuditRuleDto,
  type LmsAuditTemplateDto,
  type LmsCourseTemplateLinkDto,
} from '@/lib/fetchers/lmsAuditFetcher';

interface RuleTemplatePickerProps {
  selectedMkId: string;
  templates: LmsAuditTemplateDto[];
  linkedTemplates: LmsCourseTemplateLinkDto[];
  defaultTemplateId: string | null;
  activeTemplateId: string | null;
  sourceRulesForCreate: LmsAuditRuleDto[];
  onSelectTemplate: (templateId: string) => void;
  onChanged: () => Promise<void>;
  onTemplatesChanged: () => Promise<void>;
}

type DraftState = {
  mkId: string;
  ids: string[];
  defaultId: string | null;
};

type TemplateModalState =
  | { mode: 'create' }
  | { mode: 'edit'; template: LmsAuditTemplateDto };

function slugifyTemplateKey(name: string): string {
  const slug = name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
  return slug || 'PRESET_CUSTOM';
}

export function buildConfigRulesFromList(
  rulesList: LmsAuditRuleDto[],
): Record<string, Record<string, unknown>> {
  const rules: Record<string, Record<string, unknown>> = {};
  for (const rule of rulesList) {
    const clean: Record<string, unknown> = { ...rule };
    delete clean.id;
    delete clean.id_mata_kuliah;
    delete clean.source;
    delete clean.template_key;
    delete clean.created_at;
    delete clean.updated_at;
    delete clean.label;
    delete clean.shortLabel;
    rules[rule.activity_type] = clean;
  }
  return rules;
}

export default function RuleTemplatePicker({
  selectedMkId,
  templates,
  linkedTemplates,
  defaultTemplateId,
  activeTemplateId,
  sourceRulesForCreate,
  onSelectTemplate,
  onChanged,
  onTemplatesChanged,
}: RuleTemplatePickerProps) {
  const savedIds = useMemo(
    () => linkedTemplates.map((l) => l.template_id),
    [linkedTemplates],
  );
  const [draft, setDraft] = useState<DraftState | null>(null);
  const [saving, setSaving] = useState(false);

  const [modalState, setModalState] = useState<TemplateModalState | null>(null);
  const [tplName, setTplName] = useState('');
  const [tplDescription, setTplDescription] = useState('');
  const [savingTemplate, setSavingTemplate] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<LmsAuditTemplateDto | null>(null);
  const [deletingTemplate, setDeletingTemplate] = useState(false);

  const activeDraft = draft && draft.mkId === selectedMkId ? draft : null;
  const selectedIds = activeDraft ? activeDraft.ids : savedIds;
  const defaultId = activeDraft ? activeDraft.defaultId : defaultTemplateId;

  const isDirty = useMemo(() => {
    if (defaultId !== defaultTemplateId) return true;
    if (selectedIds.length !== savedIds.length) return true;
    const savedSet = new Set(savedIds);
    return selectedIds.some((id) => !savedSet.has(id));
  }, [defaultId, defaultTemplateId, selectedIds, savedIds]);

  const toggleTemplate = (templateId: string, checked: boolean) => {
    const nextIds = checked
      ? (selectedIds.includes(templateId) ? selectedIds : [...selectedIds, templateId])
      : selectedIds.filter((id) => id !== templateId);
    const nextDefault = checked
      ? (defaultId ?? templateId)
      : (defaultId === templateId ? (nextIds[0] ?? null) : defaultId);
    setDraft({ mkId: selectedMkId, ids: nextIds, defaultId: nextDefault });
  };

  const handleSaveLinks = async () => {
    if (!selectedMkId) return;
    setSaving(true);
    try {
      const effectiveDefault =
        defaultId && selectedIds.includes(defaultId) ? defaultId : (selectedIds[0] ?? null);
      const res = await saveCourseTemplateLinks({
        id_mata_kuliah: selectedMkId,
        template_ids: selectedIds,
        default_template_id: effectiveDefault,
      });
      if (!res.ok) {
        toast.error(res.error || 'Gagal menyimpan pilihan preset.');
        return;
      }
      setDraft(null);
      toast.success(
        selectedIds.length > 0
          ? 'Pilihan preset mata kuliah disimpan.'
          : 'Mata kuliah menggunakan standar global.',
      );
      await onChanged();
    } finally {
      setSaving(false);
    }
  };

  const openCreateModal = () => {
    setTplName('');
    setTplDescription('');
    setModalState({ mode: 'create' });
  };

  const openEditModal = (template: LmsAuditTemplateDto) => {
    setTplName(template.name);
    setTplDescription(template.description ?? '');
    setModalState({ mode: 'edit', template });
  };

  const handleSaveTemplate = async () => {
    const trimmedName = tplName.trim();
    if (trimmedName.length < 2) {
      toast.error('Nama preset minimal 2 karakter.');
      return;
    }

    setSavingTemplate(true);
    try {
      const isEdit = modalState?.mode === 'edit';
      const payload = isEdit
        ? {
            id: modalState.template.id,
            key: modalState.template.key,
            name: trimmedName,
            description: tplDescription.trim() || null,
            config: modalState.template.config,
          }
        : (() => {
            const baseKey = slugifyTemplateKey(trimmedName);
            const existingKeys = new Set(templates.map((t) => t.key));
            let uniqueKey = baseKey;
            let suffix = 2;
            while (existingKeys.has(uniqueKey)) {
              const tail = `_${suffix++}`;
              uniqueKey = `${baseKey.slice(0, 64 - tail.length)}${tail}`;
            }
            return {
              key: uniqueKey,
              name: trimmedName,
              description: tplDescription.trim() || null,
              config: {
                schemaVersion: 1,
                rules: buildConfigRulesFromList(sourceRulesForCreate),
              },
            };
          })();

      const res = await saveLmsTemplate(payload);
      if (!res.ok || !res.data) {
        toast.error(res.error || 'Gagal menyimpan preset.');
        return;
      }

      if (!isEdit) {
        const createdId = res.data.id;
        const nextIds = selectedIds.includes(createdId)
          ? selectedIds
          : [...selectedIds, createdId];
        const nextDefault = defaultId ?? createdId;
        const linkRes = await saveCourseTemplateLinks({
          id_mata_kuliah: selectedMkId,
          template_ids: nextIds,
          default_template_id: nextDefault,
        });
        setModalState(null);
        await Promise.all([onTemplatesChanged(), onChanged()]);
        onSelectTemplate(createdId);
        if (!linkRes.ok) {
          toast.warning('Preset dibuat, tapi gagal dipasang ke mata kuliah.');
          return;
        }
        setDraft(null);
        toast.success(`Preset "${trimmedName}" dibuat dan dipilih.`);
        return;
      }

      setModalState(null);
      toast.success('Preset diperbarui.');
      await Promise.all([onTemplatesChanged(), onChanged()]);
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleConfirmDeleteTemplate = async () => {
    if (!deleteTarget) return;
    setDeletingTemplate(true);
    try {
      const res = await deleteLmsTemplate(deleteTarget.id);
      if (!res.ok) {
        toast.error(res.error || 'Gagal menghapus preset.');
        return;
      }
      setDraft(null);
      setDeleteTarget(null);
      toast.success(`Preset "${deleteTarget.name}" dihapus.`);
      await Promise.all([onTemplatesChanged(), onChanged()]);
    } finally {
      setDeletingTemplate(false);
    }
  };

  if (templates.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
        Belum ada preset tersimpan.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label className="text-sm font-medium">Preset</Label>
        <div className="flex items-center gap-2">
          <Button type="button" size="sm" variant="outline" onClick={openCreateModal}>
            <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Buat
          </Button>
          {isDirty && (
            <Button size="sm" disabled={saving} onClick={() => void handleSaveLinks()}>
              {saving ? 'Menyimpan...' : 'Simpan pilihan'}
            </Button>
          )}
        </div>
      </div>

      <div className="divide-y overflow-hidden rounded-lg border">
        {templates.map((tpl) => {
          const checked = selectedIds.includes(tpl.id);
          const isDefault = checked && defaultId === tpl.id;
          const isActive = activeTemplateId === tpl.id;
          return (
            <div
              key={tpl.id}
              className={`flex items-start justify-between gap-2 px-3.5 py-3 transition-colors ${
                isActive ? 'bg-muted/70' : 'bg-card hover:bg-muted/30'
              }`}
            >
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <Checkbox
                  checked={checked}
                  onCheckedChange={(val) => toggleTemplate(tpl.id, val === true)}
                  aria-label={`Izinkan preset ${tpl.name} saat audit`}
                  className="mt-0.5"
                />
                <button
                  type="button"
                  onClick={() => onSelectTemplate(tpl.id)}
                  className="min-w-0 flex-1 space-y-0.5 text-left"
                >
                  <span className="block truncate text-sm font-medium text-foreground">
                    {tpl.name}
                  </span>
                  {tpl.description && (
                    <span className="line-clamp-1 block text-xs text-muted-foreground">
                      {tpl.description}
                    </span>
                  )}
                </button>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                {checked && (
                  isDefault ? (
                    <Badge variant="default" className="text-xs font-normal">
                      Default
                    </Badge>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                      onClick={() => setDraft({ mkId: selectedMkId, ids: selectedIds, defaultId: tpl.id })}
                    >
                      Jadikan default
                    </Button>
                  )
                )}
                {!tpl.is_system && (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-foreground"
                      aria-label={`Ubah nama preset ${tpl.name}`}
                      onClick={() => openEditModal(tpl)}
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      aria-label={`Hapus preset ${tpl.name}`}
                      onClick={() => setDeleteTarget(tpl)}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <Dialog open={Boolean(modalState)} onOpenChange={(open) => !open && setModalState(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {modalState?.mode === 'edit' ? 'Ubah Nama Preset' : 'Buat Preset Baru'}
            </DialogTitle>
            <DialogDescription>
              {modalState?.mode === 'edit'
                ? 'Ubah nama atau deskripsi.'
                : 'Salin aturan aktif ke preset baru.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="preset-name-input">Nama Preset</Label>
              <Input
                id="preset-name-input"
                value={tplName}
                onChange={(e) => setTplName(e.target.value)}
                placeholder="Contoh: Sistem Operasi Reguler"
                maxLength={120}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="preset-desc-input">Deskripsi (opsional)</Label>
              <Input
                id="preset-desc-input"
                value={tplDescription}
                onChange={(e) => setTplDescription(e.target.value)}
                placeholder="Ringkasan singkat isi preset"
                maxLength={300}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setModalState(null)}
              disabled={savingTemplate}
            >
              Batal
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => void handleSaveTemplate()}
              disabled={savingTemplate || tplName.trim().length < 2}
            >
              {savingTemplate ? 'Menyimpan...' : modalState?.mode === 'edit' ? 'Simpan' : 'Buat & Buka'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Hapus Preset?</DialogTitle>
            <DialogDescription>
              <span className="font-medium text-foreground">{deleteTarget?.name}</span> akan dilepas dari semua mata kuliah.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDeleteTarget(null)}
              disabled={deletingTemplate}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => void handleConfirmDeleteTemplate()}
              disabled={deletingTemplate}
            >
              {deletingTemplate ? 'Menghapus...' : 'Hapus'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
