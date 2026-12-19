import * as React from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Loader2, Plus, X } from 'lucide-react';

interface KelasManagerProps {
  loadingKelas: boolean;
  kelasNames: string[];
  handleRemoveKelas: (idx: number) => void;
  customKelasInput: string;
  setCustomKelasInput: (val: string) => void;
  handleAddCustomKelas: () => void;
}

export function KelasManager({
  loadingKelas,
  kelasNames,
  handleRemoveKelas,
  customKelasInput,
  setCustomKelasInput,
  handleAddCustomKelas,
}: KelasManagerProps) {
  return (
    <div className="space-y-3 sm:col-span-2">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label>Kelas terpilih</Label>
          {kelasNames.length > 0 && (
            <span className="text-xs font-mono tabular-nums text-muted-foreground">
              {kelasNames.length} kelas
            </span>
          )}
        </div>
        <div
          className={`min-h-10 px-3 py-2 flex flex-wrap items-center gap-1.5 rounded-md border text-sm ${
            kelasNames.length > 0
              ? 'border-border bg-transparent'
              : 'border-dashed border-border/80 bg-transparent'
          }`}
        >
          {loadingKelas ? (
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          ) : kelasNames.length > 0 ? (
            kelasNames.map((kelas, idx) => (
              <Badge key={kelas} variant="secondary" className="flex items-center gap-1 font-mono text-xs">
                {kelas}
                <button
                  type="button"
                  onClick={() => handleRemoveKelas(idx)}
                  className="rounded-xs hover:text-destructive focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  aria-label={`Hapus kelas ${kelas}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))
          ) : (
            <span className="text-xs text-muted-foreground">
              Otomatis terisi saat memilih praktikum, atau tambahkan manual di bawah.
            </span>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="customKelas" className="text-xs text-muted-foreground">
          Tambah manual (pisah dengan koma)
        </Label>
        <div className="flex gap-2">
          <Input
            id="customKelas"
            value={customKelasInput}
            onChange={(e) => setCustomKelasInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddCustomKelas();
              }
            }}
            placeholder="TI-46-01, TI-46-02"
          />
          <Button
            type="button"
            variant="outline"
            onClick={handleAddCustomKelas}
            aria-label="Tambah kelas manual"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Tambah</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
