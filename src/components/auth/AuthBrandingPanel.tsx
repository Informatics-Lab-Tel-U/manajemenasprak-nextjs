import { PixelBackground } from '@/components/ui/pixel-background';

interface AuthBrandingPanelProps {
  pixelText?: string;
}

export function AuthBrandingPanel({ pixelText }: AuthBrandingPanelProps) {
  return (
    <div className="w-full md:w-[52%] lg:w-[60%] flex-1 md:h-dvh relative min-h-[200px] md:min-h-0">
      <PixelBackground
        logoSrc={pixelText ? undefined : '/brand/logo-iflab.svg'}
        logoCropHeightRatio={0.8}
        pixelText={pixelText}
        className="absolute inset-0 z-0"
      />
    </div>
  );
}
