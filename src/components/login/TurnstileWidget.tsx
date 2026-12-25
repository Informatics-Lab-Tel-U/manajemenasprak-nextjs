'use client';

import { useEffect, useState } from 'react';
import { Turnstile } from '@marsidev/react-turnstile';
import type { TurnstileInstance } from '@marsidev/react-turnstile';

interface TurnstileWidgetProps {
  onVerify: (token: string | null) => void;
  onUnsupported?: () => void;
}

function getAppTheme(): 'dark' | 'light' {
  if (typeof document === 'undefined') return 'dark';
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

export function TurnstileWidget({
  onVerify,
  onUnsupported,
  ref,
}: TurnstileWidgetProps & { ref?: React.Ref<TurnstileInstance> }) {
  const siteKey = process.env.NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY;
  const [theme, setTheme] = useState<'dark' | 'light'>(getAppTheme);

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setTheme(getAppTheme());
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => observer.disconnect();
  }, []);

  if (!siteKey) {
    console.warn('Cloudflare Turnstile site key is missing in environment variables.');
    return null;
  }

  return (
    <div className="flex justify-center w-full my-2">
      <Turnstile
        ref={ref}
        siteKey={siteKey}
        injectScript={false}
        onSuccess={(token) => {
          onVerify(token);
        }}
        onExpire={() => {
          console.warn('[Turnstile] Token Expired. Requesting new verification.');
          onVerify(null);
        }}
        onError={(err) => {
          console.error('[Turnstile] Verification Error:', err);
          onVerify(null);
        }}
        onTimeout={() => {
          console.warn('[Turnstile] Verification Timeout.');
          onVerify(null);
        }}
        onUnsupported={() => {
          console.error('[Turnstile] Browser unsupported by Cloudflare Turnstile.');
          onVerify(null);
          onUnsupported?.();
        }}
        options={{
          action: 'turnstilespinv2',
          theme,
          size: 'normal',
          language: 'id',
          refreshExpired: 'auto',
          retry: 'auto',
          retryInterval: 5000,
        }}
      />
    </div>
  );
}
