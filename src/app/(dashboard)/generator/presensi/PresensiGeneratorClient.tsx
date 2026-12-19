'use client';

import * as React from 'react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { id } from 'date-fns/locale';
import { AlertCircle, ChevronDownIcon, Loader2 } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { KelasManager } from '@/components/presensi/KelasManager';
import { OptionsToggles } from '@/components/presensi/OptionsToggles';
import { PraktikumSelector } from '@/components/presensi/PraktikumSelector';
import { PRESENSI_THEMES } from '@/constants/presensiConstants';
import { usePresensi } from '@/hooks/usePresensi';
import type { ThemeKey } from '@/types/presensi';

function argbToHex(argb: string) {
  return `#${argb.length === 8 ? argb.slice(2) : argb}`;
}

export default function PresensiGeneratorClient() {
  const state = usePresensi();
  const [isGenerating, setIsGenerating] = React.useState(false);

  const canGenerate =
    !isGenerating &&
    state.kelasNames.length > 0 &&
    (state.isWeightValid || state.totalWeight === 0);

  const activeTheme = PRESENSI_THEMES[state.theme];
  const fileLabel = `${state.namaFile.trim() || 'presensi'}.xlsx`;
  const totalSheets = state.kelasNames.length + (state.generateRekapSheet && state.selectedPraktikumId ? 1 : 0);

  const weightSegments = [
    {
      key: 'tp',
      label: 'TP',
      value: state.opsi.tp.enabled && state.opsi.tp.inputType === 'number' ? state.opsi.tp.weight : 0,
      color: 'bg-foreground',
    },
    {
      key: 'jurnal',
      label: 'Jurnal',
      value: state.opsi.jurnal.enabled && state.opsi.jurnal.inputType === 'number' ? state.opsi.jurnal.weight : 0,
      color: 'bg-foreground/60',
    },
    {
      key: 'tesAkhir',
      label: 'Tes Akhir',
      value: state.opsi.tesAkhir.enabled && state.opsi.tesAkhir.inputType === 'number' ? state.opsi.tesAkhir.weight : 0,
      color: 'bg-foreground/30',
    },
  ].filter((seg) => seg.value > 0);

  const barScale = Math.max(100, state.totalWeight);

  const handleGenerate = async () => {
    if (!state.selectedPraktikumId || state.kelasNames.length === 0) {
      toast.error('Pilih praktikum dan minimal satu kelas terlebih dahulu');
      return;
    }
    if (!state.isWeightValid) {
      toast.error('Total bobot nilai harus 100%');
      return;
    }

    setIsGenerating(true);
    try {
      const { generatePresensiExcel } = await import('@/lib/spreadsheet');
      await generatePresensiExcel({
        namaFile: state.namaFile,
        kelasNames: state.kelasNames,
        jumlahModul: state.jumlahModul,
        kelasSettings: state.kelasSettings,
        opsi: state.opsi,
        asprakList: state.asprakList,
        generateRekapSheet: state.generateRekapSheet,
        theme: state.theme,
        tanggalMulaiSenin: state.globalTanggalMulai,
      });
      toast.success('File Excel berhasil dibuat dan diunduh');
    } catch (error) {
      console.error(error);
      const message = error instanceof Error ? error.message : 'Gagal membuat file presensi';
      toast.error(message);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="grid w-full grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
      <div className="space-y-4 lg:col-span-7 min-w-0">
        <Card className="bg-transparent shadow-none border-border py-5 gap-4">
          <CardHeader className="px-5">
            <CardTitle className="text-base font-semibold">Konfigurasi File & Praktikum</CardTitle>
          </CardHeader>
          <CardContent className="px-5 space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <PraktikumSelector
                praktikumList={state.praktikumList}
                selectedPraktikumId={state.selectedPraktikumId}
                setSelectedPraktikumId={state.setSelectedPraktikumId}
                loadingPraktikum={state.loadingPraktikum}
                availableJurusans={state.availableJurusans}
                selectedJurusan={state.selectedJurusan}
                setSelectedJurusan={state.setSelectedJurusan}
              />

              <KelasManager
                loadingKelas={state.loadingKelas}
                kelasNames={state.kelasNames}
                handleRemoveKelas={state.handleRemoveKelas}
                customKelasInput={state.customKelasInput}
                setCustomKelasInput={state.setCustomKelasInput}
                handleAddCustomKelas={state.handleAddCustomKelas}
              />
            </div>

            <div className="pt-1 grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="namaFile">Nama file</Label>
                <div className="relative flex items-center">
                  <Input
                    id="namaFile"
                    value={state.namaFile}
                    onChange={(e) => state.setNamaFile(e.target.value)}
                    className="pr-14"
                    placeholder="presensi"
                  />
                  <span className="pointer-events-none absolute right-3 font-mono text-xs text-muted-foreground">
                    .xlsx
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Tema warna</Label>
                <Select value={state.theme} onValueChange={(val) => state.setTheme(val as ThemeKey)}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Pilih tema" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(PRESENSI_THEMES).map(([key, themeObj]) => (
                      <SelectItem key={key} value={key}>
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="size-2.5 shrink-0 rounded-full border border-border/60"
                            style={{ backgroundColor: argbToHex(themeObj.colors.HEADER_BG) }}
                            aria-hidden="true"
                          />
                          <span>{themeObj.label}</span>
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="pt-1 space-y-3">
              <p className="text-xs font-medium text-muted-foreground">Nilai default kelas</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Mulai Modul 1</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        data-empty={!state.globalTanggalMulai}
                        className="w-full justify-between text-left font-normal data-[empty=true]:text-muted-foreground"
                      >
                        {state.globalTanggalMulai ? (
                          format(state.globalTanggalMulai, 'EEE, d MMM yyyy', { locale: id })
                        ) : (
                          <span>Pilih tanggal</span>
                        )}
                        <ChevronDownIcon />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={state.globalTanggalMulai}
                        onSelect={(date) => state.setGlobalTanggalMulai(date)}
                        defaultMonth={state.globalTanggalMulai}
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="jumlahModul">Jumlah modul</Label>
                  <Input
                    id="jumlahModul"
                    type="number"
                    min={1}
                    className="tabular-nums"
                    value={state.jumlahModul || ''}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => state.setJumlahModul(Number(e.target.value))}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="globalJumlahPraktikan">Praktikan / kelas</Label>
                  <Input
                    id="globalJumlahPraktikan"
                    type="number"
                    min={1}
                    className="tabular-nums"
                    value={state.globalJumlahPraktikan || ''}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => state.setGlobalJumlahPraktikan(Number(e.target.value))}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="globalJumlahAsprak">Asprak / kelas</Label>
                  <Input
                    id="globalJumlahAsprak"
                    type="number"
                    min={1}
                    className="tabular-nums"
                    value={state.globalJumlahAsprak || ''}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => state.setGlobalJumlahAsprak(Number(e.target.value))}
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {state.kelasNames.length > 0 && (
          <Card className="bg-transparent shadow-none border-border py-5 gap-4">
            <CardHeader className="px-5 flex flex-row items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CardTitle className="text-base font-semibold">Pengaturan per Kelas</CardTitle>
                <span className="text-xs font-mono tabular-nums text-muted-foreground">
                  {state.kelasNames.length}
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={state.applyGlobalToAll}
              >
                Terapkan default ke semua
              </Button>
            </CardHeader>
            <CardContent className="px-5 space-y-4">
              {state.kelasNames.map((kelasName, i) => {
                const jadwalList = state.kelasJadwalMap?.[kelasName] || [];
                return (
                  <div
                    key={kelasName}
                    className="space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-sm font-semibold text-foreground truncate">
                          {kelasName}
                        </span>
                        <span className="text-xs tabular-nums text-muted-foreground shrink-0">
                          #{i + 1}
                        </span>
                      </div>
                      {jadwalList.length === 1 && (
                        <span className="text-xs text-muted-foreground truncate">
                          {jadwalList[0].hari} ({jadwalList[0].jam}
                          {jadwalList[0].ruangan ? ` - ${jadwalList[0].ruangan}` : ''})
                        </span>
                      )}
                      {jadwalList.length > 1 && (
                        <Select onValueChange={(hari) => state.selectKelasJadwal(i, hari)}>
                          <SelectTrigger className="h-8 text-xs w-full sm:w-[190px]" aria-label={`Pilih jadwal ${kelasName}`}>
                            <SelectValue placeholder="Pilih jadwal" />
                          </SelectTrigger>
                          <SelectContent>
                            {jadwalList.map((j, jIdx) => (
                              <SelectItem key={jIdx} value={j.hari}>
                                {j.hari} ({j.jam})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                      <div className="sm:col-span-6 space-y-1">
                        <Label className="text-xs text-muted-foreground">Tanggal Modul 1</Label>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              data-empty={!state.kelasSettings[i]?.tanggalMulai}
                              className="h-9 w-full justify-between text-left font-normal data-[empty=true]:text-muted-foreground"
                            >
                              {state.kelasSettings[i]?.tanggalMulai ? (
                                format(state.kelasSettings[i].tanggalMulai, 'EEE, d MMM yyyy', { locale: id })
                              ) : (
                                <span>Pilih tanggal</span>
                              )}
                              <ChevronDownIcon />
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                              mode="single"
                              selected={state.kelasSettings[i]?.tanggalMulai}
                              onSelect={(date) => state.updateKelasSetting(i, 'tanggalMulai', date)}
                              defaultMonth={state.kelasSettings[i]?.tanggalMulai}
                            />
                          </PopoverContent>
                        </Popover>
                      </div>

                      <div className="sm:col-span-3 space-y-1">
                        <Label className="text-xs text-muted-foreground">Praktikan</Label>
                        <Input
                          type="number"
                          min={1}
                          className="h-9 tabular-nums"
                          placeholder="0"
                          aria-label={`Jumlah praktikan ${kelasName}`}
                          value={state.kelasSettings[i]?.jumlahPraktikan || ''}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => state.updateKelasSetting(i, 'jumlahPraktikan', Number(e.target.value))}
                        />
                      </div>

                      <div className="sm:col-span-3 space-y-1">
                        <Label className="text-xs text-muted-foreground">Asprak</Label>
                        <Input
                          type="number"
                          min={1}
                          className="h-9 tabular-nums"
                          placeholder="0"
                          aria-label={`Jumlah asprak ${kelasName}`}
                          value={state.kelasSettings[i]?.jumlahAsprak || ''}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => state.updateKelasSetting(i, 'jumlahAsprak', Number(e.target.value))}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}
      </div>

      <div className="lg:col-span-5 lg:sticky lg:top-20 min-w-0">
        <Card className="bg-transparent shadow-none border-border py-5 gap-4">
          <CardHeader className="px-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base font-semibold">Penilaian & Ringkasan</CardTitle>
              <Badge
                variant="outline"
                className={`font-mono text-xs tabular-nums ${
                  !state.isWeightValid && state.totalWeight > 0
                    ? 'border-destructive/50 text-destructive'
                    : 'text-muted-foreground'
                }`}
              >
                {state.totalWeight}%
              </Badge>
            </div>
            <div
              className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted gap-px"
              role="img"
              aria-label={`Distribusi bobot penilaian ${state.totalWeight}%`}
            >
              {weightSegments.map((seg) => (
                <div
                  key={seg.key}
                  style={{ width: `${(seg.value / barScale) * 100}%` }}
                  title={`${seg.label}: ${seg.value}%`}
                  className={`h-full transition-[width] duration-200 ${
                    !state.isWeightValid && state.totalWeight > 0 ? 'bg-destructive/80' : seg.color
                  }`}
                />
              ))}
            </div>
          </CardHeader>

          <CardContent className="px-5 space-y-4">
            <OptionsToggles
              opsi={state.opsi}
              setOpsi={state.setOpsi}
              generateRekapSheet={state.generateRekapSheet}
              onToggleRekapSheet={state.setGenerateRekapSheet}
              asprakCount={state.asprakList.length}
              loadingAsprak={state.loadingAsprak}
              hasPraktikum={!!state.selectedPraktikumId}
            />

            {!state.isWeightValid && state.totalWeight > 0 && (
              <Alert variant="destructive" className="py-2.5">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription className="text-xs tabular-nums">
                  {state.totalWeight < 100
                    ? `Total bobot harus 100% (kurang ${Number((100 - state.totalWeight).toFixed(1))}%)`
                    : `Total bobot harus 100% (lebih ${Number((state.totalWeight - 100).toFixed(1))}%)`}
                </AlertDescription>
              </Alert>
            )}
          </CardContent>

          <CardFooter className="flex flex-col items-stretch gap-3 px-5 pt-0 pb-0 border-0">
            <dl className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">File output</dt>
                <dd className="font-mono text-foreground truncate">{fileLabel}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">Isi workbook</dt>
                <dd className="tabular-nums text-foreground">
                  {state.kelasNames.length === 0
                    ? 'Belum ada kelas'
                    : `${totalSheets} sheet (${state.kelasNames.length} kelas${state.generateRekapSheet && state.selectedPraktikumId ? ' + rekap' : ''})`}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-muted-foreground">Tema</dt>
                <dd className="inline-flex items-center gap-1.5 text-foreground">
                  <span
                    className="size-2 shrink-0 rounded-full border border-border/60"
                    style={{ backgroundColor: argbToHex(activeTheme.colors.HEADER_BG) }}
                    aria-hidden="true"
                  />
                  <span>{activeTheme.label}</span>
                </dd>
              </div>
            </dl>

            <Button
              variant={canGenerate ? 'default' : 'secondary'}
              onClick={handleGenerate}
              disabled={!canGenerate}
              className="w-full"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Membuat file…
                </>
              ) : (
                'Generate File Excel'
              )}
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
