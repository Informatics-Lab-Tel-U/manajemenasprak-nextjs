'use client';

import * as React from 'react';
import type { EvidenceLogItem } from '@/hooks/useIwanEvidenceRealtime';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Bookmark,
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';

const MEDIUM_DATE_TIME_FORMATTER = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'medium',
  timeStyle: 'medium',
});

const TRIGGER_LABELS: Record<string, string> = {
  dns_etw: 'DNS',
  window_title: 'Judul jendela',
  enter_key: 'Tombol Enter',
};

export interface EvidenceDialogsProps {
  selectedEvidence: EvidenceLogItem | null;
  onClosePreview: () => void;
  deletingEvidence: EvidenceLogItem | null;
  onSetDeletingEvidence: (item: EvidenceLogItem | null) => void;
  isDeleting: boolean;
  onConfirmDelete: () => void;
  isBulkDeleteOpen: boolean;
  onSetBulkDeleteOpen: (open: boolean) => void;
  isBulkDeleting: boolean;
  activeSelectedCount: number;
  onConfirmBulkDelete: () => void;
  isRoomDeleteOpen: boolean;
  onSetRoomDeleteOpen: (open: boolean) => void;
  isRoomDeleting: boolean;
  selectedRoomFilter: string;
  selectedRoomName: string;
  onConfirmRoomBulkDelete: () => void;
  isAiValidateAllOpen: boolean;
  onSetAiValidateAllOpen: (open: boolean) => void;
  isAiValidatingAll: boolean;
  onConfirmAiValidateAll: () => void;
  markingIds: Set<string>;
  triagingIds: Set<string>;
  onToggleMark: (item: EvidenceLogItem) => void;
  onTriage: (item: EvidenceLogItem, status: 'confirmed_cheat' | 'false_positive') => void;
}

export default function EvidenceDialogs({
  selectedEvidence,
  onClosePreview,
  deletingEvidence,
  onSetDeletingEvidence,
  isDeleting,
  onConfirmDelete,
  isBulkDeleteOpen,
  onSetBulkDeleteOpen,
  isBulkDeleting,
  activeSelectedCount,
  onConfirmBulkDelete,
  isRoomDeleteOpen,
  onSetRoomDeleteOpen,
  isRoomDeleting,
  selectedRoomFilter,
  selectedRoomName,
  onConfirmRoomBulkDelete,
  isAiValidateAllOpen,
  onSetAiValidateAllOpen,
  isAiValidatingAll,
  onConfirmAiValidateAll,
  markingIds,
  triagingIds,
  onToggleMark,
  onTriage,
}: EvidenceDialogsProps) {
  return (
    <>
      <Dialog
        open={Boolean(selectedEvidence)}
        onOpenChange={(open) => {
          if (!open) onClosePreview();
        }}
      >
        <DialogContent className="grid max-h-[95vh] w-[95vw] max-w-[95vw] grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden sm:max-w-[95vw]">
          <DialogHeader>
            <DialogTitle className="tabular-nums">
              Bukti Kecurangan - {selectedEvidence?.roomName} - PC{' '}
              {selectedEvidence ? String(selectedEvidence.seatNumber) : ''}
            </DialogTitle>
          </DialogHeader>
          {selectedEvidence && (
            <>
              <div className="min-h-0 space-y-4 overflow-y-auto scrollbar-thin pr-1">
                <div className="rounded-md border border-border">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="text-xs font-medium text-muted-foreground">Jendela</TableHead>
                        <TableHead className="text-xs font-medium text-muted-foreground">Mahasiswa</TableHead>
                        <TableHead className="text-xs font-medium text-muted-foreground">Pemicu</TableHead>
                        <TableHead className="text-xs font-medium text-muted-foreground">Analisis AI</TableHead>
                        <TableHead className="text-right text-xs font-medium text-muted-foreground">Waktu</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      <TableRow className="hover:bg-transparent">
                        <TableCell className="max-w-[340px] align-top text-sm whitespace-normal break-words">
                          {selectedEvidence.windowTitle}
                        </TableCell>
                        <TableCell className="align-top text-sm whitespace-normal">
                          <div>{selectedEvidence.occupantName || '-'}</div>
                          {(selectedEvidence.occupantMatkul || selectedEvidence.occupantKelas) && (
                            <div className="text-xs text-muted-foreground">
                              {[selectedEvidence.occupantMatkul, selectedEvidence.occupantKelas]
                                .filter(Boolean)
                                .join(' - ')}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="align-top text-sm whitespace-normal">
                          <div>{selectedEvidence.matchedPattern || '-'}</div>
                          {selectedEvidence.triggerType && (
                            <div className="text-xs text-muted-foreground">
                              {TRIGGER_LABELS[selectedEvidence.triggerType] ?? selectedEvidence.triggerType}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="max-w-[340px] align-top text-sm text-muted-foreground whitespace-normal break-words">
                          <div>{selectedEvidence.aiReason || '-'}</div>
                          {typeof selectedEvidence.aiConfidence === 'number' && (
                            <div className="mt-1 text-xs tabular-nums">
                              Keyakinan {Math.round(selectedEvidence.aiConfidence * 100)}%
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="align-top text-right text-sm text-muted-foreground tabular-nums whitespace-nowrap">
                          {MEDIUM_DATE_TIME_FORMATTER.format(new Date(selectedEvidence.detectedAt))}
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
                <div className="overflow-hidden rounded-md border">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={selectedEvidence.screenshotUrl}
                    alt={`Bukti layar penuh ${selectedEvidence.deviceLabel}`}
                    className="max-h-[70vh] w-full object-contain"
                  />
                </div>
              </div>
              <DialogFooter className="flex-wrap justify-between gap-2 sm:justify-end">
                <Button
                  type="button"
                  variant={selectedEvidence.reviewStatus === 'false_positive' ? 'default' : 'outline'}
                  size="sm"
                  disabled={triagingIds.has(selectedEvidence.id)}
                  onClick={() => onTriage(selectedEvidence, 'false_positive')}
                >
                  <ShieldCheck className="h-4 w-4" />
                  False Positive
                </Button>
                <Button
                  type="button"
                  variant={selectedEvidence.reviewStatus === 'confirmed_cheat' ? 'destructive' : 'outline'}
                  size="sm"
                  disabled={triagingIds.has(selectedEvidence.id)}
                  onClick={() => onTriage(selectedEvidence, 'confirmed_cheat')}
                >
                  <ShieldAlert className="h-4 w-4" />
                  Dilarang
                </Button>
                <Button
                  type="button"
                  variant={selectedEvidence.isMarked ? 'default' : 'outline'}
                  size="sm"
                  disabled={markingIds.has(selectedEvidence.id)}
                  onClick={() => onToggleMark(selectedEvidence)}
                >
                  <Bookmark
                    className={
                      selectedEvidence.isMarked ? 'h-4 w-4 fill-current' : 'h-4 w-4'
                    }
                  />
                  {selectedEvidence.isMarked ? 'Ditandai' : 'Tandai'}
                </Button>
                <Button asChild variant="outline" size="sm">
                  <a
                    href={selectedEvidence.screenshotUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Buka Gambar Asli
                  </a>
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => onSetDeletingEvidence(selectedEvidence)}
                >
                  <Trash2 className="h-4 w-4" />
                  Hapus Bukti
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onClosePreview}
                >
                  Tutup
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deletingEvidence)}
        onOpenChange={(open) => {
          if (!open) onSetDeletingEvidence(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Bukti Kecurangan?</AlertDialogTitle>
            <AlertDialogDescription>
              Catatan insiden untuk <strong>PC {deletingEvidence?.seatNumber}</strong> di ruangan{' '}
              {deletingEvidence?.roomName} beserta file screenshot di Supabase Storage akan dihapus permanen.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={isDeleting}
              onClick={onConfirmDelete}
              variant="destructive"
            >
              {isDeleting ? 'Menghapus...' : 'Hapus Permanen'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={isBulkDeleteOpen}
        onOpenChange={(open) => {
          if (!isBulkDeleting) onSetBulkDeleteOpen(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus {activeSelectedCount} Bukti Kecurangan?</AlertDialogTitle>
            <AlertDialogDescription>
              Sebanyak <strong>{activeSelectedCount}</strong> catatan insiden beserta file
              screenshot terkait di Supabase Storage akan dihapus permanen dan tidak dapat
              dikembalikan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isBulkDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={isBulkDeleting}
              onClick={onConfirmBulkDelete}
              variant="destructive"
            >
              {isBulkDeleting ? 'Menghapus...' : `Hapus ${activeSelectedCount} Item`}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={isRoomDeleteOpen}
        onOpenChange={(open) => {
          if (!isRoomDeleting) onSetRoomDeleteOpen(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Semua Log Ruangan {selectedRoomName}?</AlertDialogTitle>
            <AlertDialogDescription>
              Seluruh catatan log kecurangan beserta file screenshot di ruangan{' '}
              <strong>{selectedRoomName}</strong> akan dihapus permanen dan tidak dapat
              dikembalikan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isRoomDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={isRoomDeleting}
              onClick={onConfirmRoomBulkDelete}
              variant="destructive"
            >
              {isRoomDeleting ? 'Menghapus...' : 'Hapus Log Ruangan'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={isAiValidateAllOpen}
        onOpenChange={(open) => {
          if (!isAiValidatingAll) onSetAiValidateAllOpen(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Validasi {selectedRoomFilter !== 'ALL' ? `Log Ruangan ${selectedRoomName}` : 'Semua Log'} dengan AI?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Seluruh log kecurangan
              {selectedRoomFilter !== 'ALL' ? (
                <>
                  {' '}
                  di ruangan <strong>{selectedRoomName}</strong>
                </>
              ) : (
                ''
              )}{' '}
              akan dimasukkan ulang ke antrean AI (<em>Menganalisis</em>) untuk diklasifikasikan
              ulang menggunakan model vision dan knowledge base terbaru.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isAiValidatingAll}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={isAiValidatingAll}
              onClick={onConfirmAiValidateAll}
            >
              {isAiValidatingAll ? 'Mengantrekan...' : 'Ya, Validasi Semua'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
