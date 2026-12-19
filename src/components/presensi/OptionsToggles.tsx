import * as React from 'react';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { PresensiFormOptions } from '@/types/presensi';

type AssessmentKey = 'tp' | 'jurnal' | 'tesAkhir';
type TargetComponent = 'tp' | 'jurnal' | 'tesAkhir';

interface AssessmentMeta {
  key: AssessmentKey;
  label: string;
  weightLabel: string;
  defaultTarget: TargetComponent;
  targets: { value: TargetComponent; label: string }[];
}

const ASSESSMENT_ITEMS: AssessmentMeta[] = [
  {
    key: 'tp',
    label: 'Tugas Pendahuluan',
    weightLabel: 'Bobot TP',
    defaultTarget: 'jurnal',
    targets: [
      { value: 'jurnal', label: 'Jurnal' },
      { value: 'tesAkhir', label: 'Tes Akhir' },
    ],
  },
  {
    key: 'jurnal',
    label: 'Jurnal / Test Awal',
    weightLabel: 'Bobot Jurnal',
    defaultTarget: 'tesAkhir',
    targets: [
      { value: 'tesAkhir', label: 'Tes Akhir' },
      { value: 'tp', label: 'Tugas Pendahuluan' },
    ],
  },
  {
    key: 'tesAkhir',
    label: 'Tes Akhir',
    weightLabel: 'Bobot Tes Akhir',
    defaultTarget: 'jurnal',
    targets: [
      { value: 'jurnal', label: 'Jurnal' },
      { value: 'tp', label: 'Tugas Pendahuluan' },
    ],
  },
];

interface OptionsTogglesProps {
  opsi: PresensiFormOptions;
  setOpsi: (val: PresensiFormOptions) => void;
  generateRekapSheet: boolean;
  onToggleRekapSheet: (val: boolean) => void;
  asprakCount: number;
  loadingAsprak: boolean;
  hasPraktikum: boolean;
}

function AssessmentRow({
  meta,
  opsi,
  setOpsi,
}: {
  meta: AssessmentMeta;
  opsi: PresensiFormOptions;
  setOpsi: (val: PresensiFormOptions) => void;
}) {
  const item = opsi[meta.key];
  const updateItem = (patch: Partial<typeof item>) => {
    setOpsi({
      ...opsi,
      [meta.key]: {
        ...item,
        ...patch,
      },
    } as PresensiFormOptions);
  };

  const targetLabel =
    meta.targets.find((t) => t.value === item.reducibility?.targetComponent)?.label ??
    meta.targets[0].label;

  return (
    <div className="space-y-2.5">
      <div className="flex min-h-9 flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <Checkbox
            id={`opsi-${meta.key}`}
            checked={item.enabled}
            onCheckedChange={(checked) => updateItem({ enabled: checked === true })}
          />
          <Label
            htmlFor={`opsi-${meta.key}`}
            className={`text-sm font-medium cursor-pointer ${!item.enabled ? 'text-muted-foreground' : 'text-foreground'}`}
          >
            {meta.label}
          </Label>
        </div>

        {item.enabled && (
          <div className="flex flex-wrap items-center gap-2 sm:justify-end pl-6 sm:pl-0">
            <Select
              value={item.inputType}
              onValueChange={(val) => updateItem({ inputType: val as 'number' | 'boolean' })}
            >
              <SelectTrigger className="h-9 w-[150px] text-sm" aria-label={`Tipe penilaian ${meta.label}`}>
                <SelectValue placeholder="Tipe Input" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="number">Angka (0-100)</SelectItem>
                <SelectItem value="boolean">YA / TIDAK</SelectItem>
              </SelectContent>
            </Select>

            {item.inputType === 'number' && (
              <div className="flex items-center gap-1.5">
                <Input
                  type="number"
                  step="0.1"
                  min={0}
                  max={100}
                  value={item.weight || ''}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => updateItem({ weight: parseFloat(e.target.value) || 0 })}
                  className="h-9 w-20 text-sm tabular-nums"
                  aria-label={meta.weightLabel}
                />
                <span className="text-xs text-muted-foreground">%</span>
              </div>
            )}
          </div>
        )}
      </div>

      {item.enabled && item.inputType === 'boolean' && (
        <div className="pl-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:flex-wrap">
          <div className="flex items-center gap-2">
            <Checkbox
              id={`opsi-${meta.key}-reducibility`}
              checked={item.reducibility?.enabled ?? false}
              onCheckedChange={(checked) =>
                updateItem({
                  reducibility: {
                    enabled: checked === true,
                    targetComponent: (item.reducibility?.targetComponent || meta.defaultTarget) as never,
                    reductionPercent: item.reducibility?.reductionPercent ?? 30,
                  },
                })
              }
            />
            <Label htmlFor={`opsi-${meta.key}-reducibility`} className="text-xs font-normal text-muted-foreground cursor-pointer">
              Reduksi nilai jika TIDAK
            </Label>
          </div>

          {item.reducibility?.enabled && (
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={item.reducibility.targetComponent}
                onValueChange={(val) =>
                  updateItem({
                    reducibility: {
                      ...item.reducibility!,
                      targetComponent: val as never,
                    },
                  })
                }
              >
                <SelectTrigger className="h-9 w-[160px] text-sm" aria-label={`Target reduksi ${meta.label}`}>
                  <SelectValue placeholder="Pilih Target" />
                </SelectTrigger>
                <SelectContent>
                  {meta.targets.map((target) => (
                    <SelectItem key={target.value} value={target.value}>
                      {target.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="flex items-center gap-1.5">
                <Input
                  type="number"
                  min={1}
                  max={100}
                  value={item.reducibility.reductionPercent || ''}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) =>
                    updateItem({
                      reducibility: {
                        ...item.reducibility!,
                        reductionPercent: Math.min(100, Math.max(0, parseFloat(e.target.value) || 0)),
                      },
                    })
                  }
                  className="h-9 w-20 text-sm tabular-nums"
                  aria-label={`Persentase potongan ${meta.label}`}
                />
                <span className="text-xs text-muted-foreground">%</span>
              </div>
              <span className="text-xs text-muted-foreground">
                {targetLabel} dipotong {item.reducibility.reductionPercent}%
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function OptionsToggles({
  opsi,
  setOpsi,
  generateRekapSheet,
  onToggleRekapSheet,
  asprakCount,
  loadingAsprak,
  hasPraktikum,
}: OptionsTogglesProps) {
  return (
    <div className="space-y-2.5">
      {ASSESSMENT_ITEMS.map((meta) => (
        <AssessmentRow key={meta.key} meta={meta} opsi={opsi} setOpsi={setOpsi} />
      ))}

      <div className="flex min-h-9 items-center gap-2.5">
        <Checkbox
          id="opsi-rate"
          checked={opsi.rate}
          onCheckedChange={(checked) => setOpsi({ ...opsi, rate: checked === true })}
        />
        <Label
          htmlFor="opsi-rate"
          className={`text-sm font-medium cursor-pointer ${!opsi.rate ? 'text-muted-foreground' : 'text-foreground'}`}
        >
          Rate Asprak
        </Label>
      </div>

      <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Checkbox
            id="opsi-rekap"
            checked={generateRekapSheet}
            disabled={!hasPraktikum}
            onCheckedChange={(checked) => onToggleRekapSheet(checked === true)}
          />
          <Label
            htmlFor="opsi-rekap"
            className={`text-sm font-medium cursor-pointer ${!hasPraktikum ? 'text-muted-foreground' : 'text-foreground'}`}
          >
            Rekapitulasi & Nilai Asprak
          </Label>
        </div>
        <span className="text-xs tabular-nums text-muted-foreground">
          {!hasPraktikum
            ? 'Pilih praktikum terlebih dahulu'
            : loadingAsprak
              ? 'Memuat data asprak…'
              : `${asprakCount} asprak tersedia`}
        </span>
      </div>
    </div>
  );
}
