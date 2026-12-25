import * as React from 'react';
import StarterKit from '@tiptap/starter-kit';
import { renderToReactElement } from '@tiptap/static-renderer/pm/react';
import { ExternalLink, FileText } from 'lucide-react';
import { AttachmentNode } from './attachment';
import { normalizeTiptapContent } from '@/lib/tiptap-utils';

const ONEDRIVE_CDN_ICON =
  'https://cdn.jsdelivr.net/gh/glincker/thesvg@main/public/icons/microsoft-onedrive/default.svg';

function safeUrl(raw?: unknown): string {
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (!value || value === '#') return '#';
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'mailto:') {
      return parsed.toString();
    }
  } catch {
  }
  return '#';
}

type TiptapViewerProps = {
  content: Record<string, any> | null;
  className?: string;
};

export function TiptapViewer({ content, className = '' }: TiptapViewerProps) {
  const rendered = React.useMemo(() => {
    if (!content) return null;
    try {
      const normalizedContent = normalizeTiptapContent(content);
      return renderToReactElement({
        content: normalizedContent,
        extensions: [
          StarterKit.configure({
            link: {
              openOnClick: true,
              autolink: true,
              HTMLAttributes: {
                target: '_blank',
                rel: 'noopener noreferrer',
                class: 'text-primary underline hover:text-primary/80 cursor-pointer',
              },
            },
          }),
          AttachmentNode,
        ],
        options: {
          nodeMapping: {
            attachment: ({ node }) => {
              const title = String(node.attrs?.title || 'Lampiran Dokumen');
              const fileType = String(node.attrs?.fileType || 'Document');
              const downloadUrl = safeUrl(node.attrs?.downloadUrl);
              const driveType = String(node.attrs?.driveType || 'drive');
              const buttonText = String(node.attrs?.buttonText || 'Buka Link');
              const isOneDrive =
                driveType === 'onedrive' ||
                downloadUrl.includes('onedrive') ||
                downloadUrl.includes('1drv.ms') ||
                downloadUrl.includes('sharepoint');

              return (
                <div className="attachment-card-wrapper">
                  <div className="attachment-card-left">
                    <div className="attachment-icon-box">
                      <FileText className="size-5 stroke-[1.5]" />
                    </div>
                    <div className="attachment-info">
                      <span className="attachment-title">{title}</span>
                      <span className="attachment-meta">{fileType}</span>
                    </div>
                  </div>
                  <div className="attachment-card-right">
                    <a
                      href={downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="attachment-download-btn"
                    >
                      {isOneDrive ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={ONEDRIVE_CDN_ICON}
                          alt="OneDrive"
                          className="size-3.5 object-contain block m-0 p-0"
                        />
                      ) : (
                        <ExternalLink className="size-3.5" />
                      )}
                      <span>{buttonText}</span>
                    </a>
                  </div>
                </div>
              );
            },
          },
          markMapping: {
            link: ({ mark, children }) => (
              <a
                href={safeUrl(mark.attrs?.href)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline hover:text-primary/80 cursor-pointer"
              >
                {children}
              </a>
            ),
          },
        },
      });
    } catch (error) {
      console.error('Error rendering Tiptap content', error);
      return null;
    }
  }, [content]);

  if (!rendered) {
    return null;
  }

  return (
    <div
      className={`prose prose-sm sm:prose-base dark:prose-invert max-w-none prose-p:my-1.5 prose-ul:my-1.5 prose-ol:my-1.5 prose-li:my-0.5 prose-headings:mt-4 prose-headings:mb-2 ${className}`}
    >
      {rendered}
    </div>
  );
}
