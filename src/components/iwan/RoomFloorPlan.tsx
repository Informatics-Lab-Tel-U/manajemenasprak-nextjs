'use client';

import * as React from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

export interface FloorPlanDevice {
  id: string;
  label: string;
  seatNumber: number;
  macAddress: string;
  localIp: string;
  computedStatus: 'online' | 'offline' | 'streaming';
}

export interface FloorPlanEvidence {
  id: string;
  seatNumber: number;
  windowTitle: string;
}

interface SeatSlot {
  seatNumber: number;
  x: number;
  y: number;
  rotate: number;
}

const ROW_YS = [
  294.88, 340.76, 386.64, 432.52, 478.4, 524.28, 570.16, 616.04, 661.92, 707.8,
] as const;

const SIDE_SLOTS: ReadonlyArray<Omit<SeatSlot, 'seatNumber'>> = [
  { x: 625.71, y: 534.92, rotate: 0.65 },
  { x: 624.48, y: 588.38, rotate: 1.98 },
  { x: 622.02, y: 641.8, rotate: 3.31 },
  { x: 618.31, y: 695.15, rotate: 4.64 },
  { x: 613.36, y: 748.4, rotate: 5.97 },
  { x: 607.18, y: 801.53, rotate: 7.3 },
  { x: 599.77, y: 854.49, rotate: 8.63 },
  { x: 591.14, y: 907.27, rotate: 9.96 },
];

const SEAT_SLOTS: SeatSlot[] = [
  // Kolom 1 (Kiri, atas -> bawah: 01..10)
  ...ROW_YS.map((y, idx) => ({
    seatNumber: idx + 1,
    x: 245.8,
    y,
    rotate: 0,
  })),
  // Kolom 2 (Kiri-dalam, bawah -> atas: 11..20)
  ...[...ROW_YS].reverse().map((y, idx) => ({
    seatNumber: 11 + idx,
    x: 285.48,
    y,
    rotate: 180,
  })),
  // Kolom 3 (Kanan-dalam, atas -> bawah: 21..30)
  ...ROW_YS.map((y, idx) => ({
    seatNumber: 21 + idx,
    x: 439.86,
    y,
    rotate: 0,
  })),
  // Kolom 4 (Kanan, bawah -> atas: 31..40)
  ...[...ROW_YS].reverse().map((y, idx) => ({
    seatNumber: 31 + idx,
    x: 479.54,
    y,
    rotate: 180,
  })),
  // Kolom 5 (Samping kanan melengkung, atas -> bawah: 41..48)
  ...SIDE_SLOTS.map((slot, idx) => ({
    seatNumber: 41 + idx,
    ...slot,
  })),
];

const STATUS_LABEL: Record<FloorPlanDevice['computedStatus'], string> = {
  online: 'Online',
  offline: 'Offline',
  streaming: 'Streaming',
};

function getWorkstationClasses(
  dev: FloorPlanDevice | undefined,
  hasAlert: boolean,
  inCapacity: boolean,
) {
  if (!inCapacity) {
    return {
      desk: 'fill-transparent stroke-muted-foreground/45 opacity-50',
      detail: 'stroke-muted-foreground/45 opacity-50',
      text: 'fill-muted-foreground/60',
    };
  }
  if (!dev) {
    return {
      desk: 'fill-background stroke-muted-foreground/60 [stroke-dasharray:3_2]',
      detail: 'stroke-muted-foreground/60',
      text: 'fill-muted-foreground',
    };
  }
  if (hasAlert) {
    return {
      desk: 'fill-destructive/15 stroke-destructive',
      detail: 'stroke-destructive',
      text: 'fill-destructive',
    };
  }
  if (dev.computedStatus === 'streaming') {
    return {
      desk: 'fill-blue-500/15 stroke-blue-500',
      detail: 'stroke-blue-500',
      text: 'fill-blue-600 dark:fill-blue-400',
    };
  }
  if (dev.computedStatus === 'online') {
    return {
      desk: 'fill-emerald-500/15 stroke-emerald-500',
      detail: 'stroke-emerald-500',
      text: 'fill-emerald-700 dark:fill-emerald-400',
    };
  }
  return {
    desk: 'fill-muted/50 stroke-muted-foreground/60',
    detail: 'stroke-muted-foreground/60',
    text: 'fill-muted-foreground',
  };
}

interface RoomFloorPlanProps {
  capacity: number;
  claimedDeviceMap: Map<number, FloorPlanDevice>;
  latestEvidenceBySeat: Map<number, FloorPlanEvidence>;
  onSelectEvidence: (seatNumber: number) => void;
}

export function RoomFloorPlan({
  capacity,
  claimedDeviceMap,
  latestEvidenceBySeat,
  onSelectEvidence,
}: RoomFloorPlanProps) {
  function renderFloorSvg(horizontal: boolean) {
    const viewBox = horizontal ? '24 24 970 654' : '24 24 654 970';
    const textRotationOffset = horizontal ? 90 : 0;

    return (
      <svg
        viewBox={viewBox}
        fill="none"
        shapeRendering="geometricPrecision"
        role="img"
        aria-label="Denah arsitektural ruang praktikum"
        className={
          horizontal
            ? 'h-auto w-full max-w-[920px] text-foreground/80 select-none'
            : 'h-auto w-full max-w-[460px] text-foreground/80 select-none'
        }
      >
        <g transform={horizontal ? 'translate(0, 702) rotate(-90)' : undefined}>
          {/* Dinding solid */}
          <g stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
            <line x1="48.00" y1="160.74" x2="607.15" y2="48.00" />
            <path d="M 48.00 160.74 L 50.83 175.07 L 53.53 189.41 L 56.12 203.78 L 58.59 218.16 L 60.94 232.57 L 63.17 247.00 L 65.28 261.44 L 67.27 275.90 L 69.14 290.38 L 70.89 304.87 L 72.52 319.38 L 74.03 333.90 L 75.42 348.43 L 76.69 362.97 L 77.84 377.52 L 78.87 392.08 L 79.77 406.65 L 80.56 421.23 L 81.23 435.81 L 81.77 450.40 L 82.19 464.99 L 82.50 479.58 L 82.68 494.18 L 82.74 508.78 L 82.68 523.38 L 82.50 537.97 L 82.19 552.57 L 81.77 567.16 L 81.23 581.75 L 80.56 596.33 L 79.77 610.90 L 78.87 625.47 L 77.84 640.04 L 76.69 654.59 L 75.42 669.13 L 74.03 683.66 L 72.52 698.18 L 70.89 712.69 L 69.14 727.18 L 67.27 741.66 L 65.28 756.12 L 63.17 770.56 L 60.94 784.99 L 58.59 799.39 L 56.12 813.78 L 53.53 828.15 L 50.83 842.49 L 48.00 856.81" />
          </g>

          {/* Dinding kaca */}
          <g stroke="currentColor" strokeWidth={1.35} strokeLinecap="round" strokeLinejoin="round" opacity={0.75}>
            <path d="M 603.80 48.67 L 604.65 52.91 L 605.49 57.14 L 606.33 61.38 L 607.15 65.61 L 607.97 69.85 L 608.78 74.09 L 609.58 78.33 L 610.38 82.58" />
            <path d="M 627.91 190.85 L 630.08 207.00 L 632.14 223.16 L 634.08 239.34 L 635.91 255.53 L 637.63 271.73 L 639.23 287.94 L 640.72 304.17 L 642.09 320.41 L 643.36 336.65 L 644.50 352.90 L 645.54 369.16 L 646.46 385.43 L 647.26 401.70 L 647.96 417.98 L 648.54 434.27 L 649.00 450.55 L 649.35 466.84 L 649.59 483.13 L 649.71 499.43 L 649.72 515.72 L 649.61 532.01 L 649.39 548.30 L 649.06 564.59 L 648.61 580.88 L 648.05 597.16 L 647.37 613.44 L 646.58 629.72 L 645.68 645.99 L 644.66 662.25 L 643.53 678.50 L 642.29 694.75 L 640.93 710.98 L 639.46 727.21 L 637.87 743.43 L 636.17 759.63 L 634.36 775.82 L 632.43 792.00 L 630.40 808.17 L 628.24 824.32 L 625.98 840.45 L 623.60 856.57 L 621.11 872.67 L 618.51 888.76 L 615.79 904.82 L 612.96 920.87 L 610.02 936.90 L 606.97 952.90 L 603.80 968.88" />
            <line x1="48.67" y1="853.47" x2="607.82" y2="966.21" />
            <path d="M 610.49 47.33 L 611.34 51.57 L 612.19 55.82 L 613.02 60.06 L 613.85 64.31 L 614.67 68.57 L 615.48 72.82 L 616.29 77.07 L 617.08 81.33" />
            <path d="M 634.67 189.92 L 636.85 206.11 L 638.91 222.32 L 640.86 238.55 L 642.69 254.79 L 644.41 271.04 L 646.02 287.30 L 647.51 303.57 L 648.89 319.85 L 650.16 336.15 L 651.31 352.45 L 652.35 368.75 L 653.27 385.07 L 654.08 401.39 L 654.77 417.72 L 655.35 434.05 L 655.82 450.38 L 656.17 466.72 L 656.41 483.06 L 656.53 499.40 L 656.54 515.74 L 656.43 532.08 L 656.21 548.42 L 655.88 564.76 L 655.43 581.09 L 654.86 597.42 L 654.19 613.75 L 653.40 630.07 L 652.49 646.39 L 651.47 662.70 L 650.33 679.00 L 649.09 695.29 L 647.72 711.58 L 646.25 727.85 L 644.66 744.11 L 642.95 760.37 L 641.13 776.61 L 639.20 792.83 L 637.16 809.05 L 635.00 825.24 L 632.73 841.43 L 630.34 857.59 L 627.85 873.74 L 625.23 889.87 L 622.51 905.98 L 619.67 922.08 L 616.72 938.15 L 613.66 954.20 L 610.49 970.23" />
            <line x1="47.33" y1="860.16" x2="606.47" y2="972.90" />
          </g>

          {/* Mullion kaca */}
          <g stroke="currentColor" strokeWidth={1} opacity={0.65}>
            <line x1="634.70" y1="244.69" x2="641.48" y2="243.92" />
            <line x1="641.27" y1="310.52" x2="648.07" y2="309.94" />
            <line x1="645.97" y1="376.52" x2="652.78" y2="376.13" />
            <line x1="648.79" y1="442.62" x2="655.61" y2="442.43" />
            <line x1="649.73" y1="508.78" x2="656.55" y2="508.78" />
            <line x1="648.79" y1="574.93" x2="655.61" y2="575.13" />
            <line x1="645.97" y1="641.04" x2="652.78" y2="641.42" />
            <line x1="641.27" y1="707.03" x2="648.07" y2="707.61" />
            <line x1="634.70" y1="772.87" x2="641.48" y2="773.64" />
            <line x1="626.26" y1="838.49" x2="633.01" y2="839.46" />
            <line x1="615.96" y1="903.85" x2="622.68" y2="905.00" />
            <line x1="128.55" y1="869.58" x2="127.20" y2="876.26" />
            <line x1="208.43" y1="885.68" x2="207.08" y2="892.37" />
            <line x1="288.31" y1="901.79" x2="286.96" y2="908.48" />
            <line x1="368.19" y1="917.90" x2="366.84" y2="924.58" />
            <line x1="448.06" y1="934.00" x2="446.72" y2="940.69" />
            <line x1="527.94" y1="950.11" x2="526.59" y2="956.79" />
          </g>

          {/* Pilar sudut */}
          <g stroke="currentColor" strokeWidth={2} className="fill-background">
            <rect x="-6.82" y="-6.82" width="13.64" height="13.64" transform="translate(48.00,160.74) rotate(-11.40)" />
            <rect x="-6.82" y="-6.82" width="13.64" height="13.64" transform="translate(607.15,48.00) rotate(-11.40)" />
            <rect x="-6.82" y="-6.82" width="13.64" height="13.64" transform="translate(48.00,856.81) rotate(11.40)" />
            <rect x="-6.82" y="-6.82" width="13.64" height="13.64" transform="translate(607.15,969.56) rotate(11.40)" />
          </g>

          {/* Pintu ganda */}
          <g>
            <line stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" x1="613.73" y1="81.95" x2="561.68" y2="90.38" />
            <line stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" x1="631.29" y1="190.38" x2="579.25" y2="198.81" />
            <path stroke="currentColor" strokeWidth={1} strokeDasharray="4 3" opacity={0.55} d="M 622.16 134.00 A 52.73 52.73 0 0 1 561.68 90.38" />
            <path stroke="currentColor" strokeWidth={1} strokeDasharray="4 3" opacity={0.55} d="M 622.86 138.34 A 52.73 52.73 0 0 0 579.25 198.81" />
          </g>

          {/* Furnitur depan & lemari samping */}
          <g stroke="currentColor" strokeWidth={1.25} strokeLinejoin="round" opacity={0.65}>
            <rect x="-26.04" y="-16.74" width="52.08" height="33.48" rx="2" transform="translate(99.10,183.33) rotate(-11.40)" />
            <rect x="-46.50" y="-7.44" width="93.00" height="14.88" rx="1" transform="translate(187.10,158.00) rotate(-11.40)" />
            <rect x="-91.14" y="-3.10" width="182.28" height="6.20" transform="translate(351.90,109.59) rotate(-11.40)" />
            <rect x="-43.71" y="-14.26" width="87.42" height="28.52" rx="1" transform="translate(516.26,87.83) rotate(-11.40)" />
            <line x1="499.16" y1="76.73" x2="504.79" y2="104.69" />
            <line x1="527.72" y1="70.97" x2="533.36" y2="98.93" />
            <path d="M 629.85 227.45 L 630.99 236.94 L 632.09 246.45 L 633.15 255.95 L 634.17 265.46 L 635.15 274.98 L 636.10 284.49 L 637.00 294.02 L 637.86 303.54 L 638.69 313.07 L 639.47 322.61 L 640.22 332.14 L 640.93 341.68 L 641.59 351.22 L 642.22 360.77 L 642.81 370.31 L 643.36 379.86 L 643.87 389.41 L 644.34 398.97 L 644.78 408.52 L 645.17 418.08 L 645.52 427.64 L 645.84 437.20 L 646.11 446.76 L 646.35 456.32 L 646.54 465.88 L 646.70 475.45 L 646.82 485.01 L 646.90 494.58 L 618.38 494.75 L 618.30 485.30 L 618.18 475.86 L 618.03 466.41 L 617.83 456.96 L 617.60 447.52 L 617.33 438.08 L 617.02 428.63 L 616.67 419.19 L 616.28 409.75 L 615.86 400.31 L 615.39 390.88 L 614.89 381.44 L 614.34 372.01 L 613.76 362.58 L 613.14 353.15 L 612.48 343.73 L 611.78 334.31 L 611.04 324.89 L 610.27 315.47 L 609.45 306.06 L 608.60 296.65 L 607.71 287.25 L 606.78 277.84 L 605.81 268.45 L 604.80 259.05 L 603.75 249.66 L 602.67 240.28 L 601.54 230.90 Z" />
            <line x1="605.81" y1="268.45" x2="634.17" y2="265.46" />
            <line x1="609.45" y1="306.06" x2="637.86" y2="303.54" />
            <line x1="612.48" y1="343.73" x2="640.93" y2="341.68" />
            <line x1="614.89" y1="381.44" x2="643.36" y2="379.86" />
            <line x1="616.67" y1="419.19" x2="645.17" y2="418.08" />
            <line x1="617.83" y1="456.96" x2="646.35" y2="456.32" />
          </g>

          {/* Proyektor */}
          <rect
            x="-9.92"
            y="-8.06"
            width="19.84"
            height="16.12"
            rx="2"
            stroke="currentColor"
            strokeWidth={1.4}
            className="fill-background"
            transform="translate(265.64,409.58)"
          />

          {/* 48 Workstation */}
          <g>
            {SEAT_SLOTS.map(({ seatNumber, x, y, rotate }) => {
              const inCapacity = seatNumber <= capacity;
              const dev = inCapacity ? claimedDeviceMap.get(seatNumber) : undefined;
              const seatEvidence = inCapacity ? latestEvidenceBySeat.get(seatNumber) : undefined;
              const hasAlert = Boolean(seatEvidence);
              const classes = getWorkstationClasses(dev, hasAlert, inCapacity);
              const label = String(seatNumber).padStart(2, '0');

              const node = (
                <g
                  key={seatNumber}
                  transform={`translate(${x},${y}) rotate(${rotate})`}
                  onClick={hasAlert ? () => onSelectEvidence(seatNumber) : undefined}
                  onKeyDown={
                    hasAlert
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onSelectEvidence(seatNumber);
                          }
                        }
                      : undefined
                  }
                  role={hasAlert ? 'button' : undefined}
                  tabIndex={hasAlert ? 0 : undefined}
                  aria-label={
                    hasAlert
                      ? `Kursi ${label}, ${dev?.label ?? ''} terdeteksi kecurangan. Tekan untuk melihat bukti.`
                      : undefined
                  }
                  className={hasAlert ? 'cursor-pointer focus:outline-none' : undefined}
                >
                  <rect
                    x="-19.22"
                    y="-22.32"
                    width="38.44"
                    height="44.64"
                    rx="2.2"
                    strokeWidth={1.5}
                    className={classes.desk}
                  />
                  <line
                    x1="12.5"
                    y1="-14.26"
                    x2="12.5"
                    y2="14.26"
                    strokeWidth={1.6}
                    strokeLinecap="round"
                    className={classes.detail}
                  />
                  <rect
                    x="-40.92"
                    y="-11.78"
                    width="23.56"
                    height="23.56"
                    rx="4"
                    strokeWidth={1.25}
                    className={classes.desk}
                  />
                  <path
                    d="M -40.58 -11.16 Q -44.98 0 -40.58 11.16"
                    strokeWidth={1.25}
                    strokeLinecap="round"
                    className={classes.detail}
                  />
                  {inCapacity && (
                    <text
                      x="-2"
                      y="0"
                      textAnchor="middle"
                      dominantBaseline="central"
                      textRendering="geometricPrecision"
                      transform={`rotate(${-rotate + textRotationOffset} -2 0)`}
                      className={`font-mono text-[11px] font-semibold ${classes.text}`}
                    >
                      {label}
                    </text>
                  )}
                </g>
              );

              if (!dev) return node;

              return (
                <Tooltip key={seatNumber}>
                  <TooltipTrigger asChild>{node}</TooltipTrigger>
                <TooltipContent>
                  {dev.label} -{' '}
                  {seatEvidence
                    ? 'Kecurangan terdeteksi (Klik untuk bukti)'
                    : STATUS_LABEL[dev.computedStatus]}
                </TooltipContent>
                </Tooltip>
              );
            })}
          </g>
        </g>
      </svg>
    );
  }

  return (
    <>
      <div className="hidden md:flex justify-center overflow-x-auto">
        {renderFloorSvg(true)}
      </div>
      <div className="flex md:hidden justify-center overflow-x-auto">
        {renderFloorSvg(false)}
      </div>
    </>
  );
}
