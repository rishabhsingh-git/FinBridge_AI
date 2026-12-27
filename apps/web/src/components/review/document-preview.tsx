'use client';

import { Download, ExternalLink, FileText, Image as ImageIcon } from 'lucide-react';
import type { DocumentDto } from '@fin-bridge/types';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

interface DocumentPreviewProps {
  document: DocumentDto | null;
  loading?: boolean;
}

export function DocumentPreview({ document, loading }: DocumentPreviewProps) {
  if (loading || !document) {
    return (
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-border/60 px-4 py-3">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-7 w-20" />
        </div>
        <div className="flex-1 p-4">
          <Skeleton className="h-full w-full" />
        </div>
      </div>
    );
  }

  const isImage = document.mimeType?.startsWith('image/');
  const isPdf = document.mimeType === 'application/pdf';
  const url = document.previewUrl ?? document.downloadUrl;

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-3 border-b border-border/60 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          {isImage ? (
            <ImageIcon className="h-4 w-4 text-muted-foreground" />
          ) : (
            <FileText className="h-4 w-4 text-muted-foreground" />
          )}
          <p className="truncate text-sm font-medium">{document.originalName}</p>
        </div>
        {url && (
          <div className="flex items-center gap-1">
            <a href={url} target="_blank" rel="noreferrer">
              <Button size="sm" variant="ghost" className="gap-1.5 text-xs">
                <ExternalLink className="h-3.5 w-3.5" /> Open
              </Button>
            </a>
            {document.downloadUrl && (
              <a href={document.downloadUrl} download={document.originalName}>
                <Button size="sm" variant="ghost" className="gap-1.5 text-xs">
                  <Download className="h-3.5 w-3.5" />
                </Button>
              </a>
            )}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-hidden bg-background/40">
        {!url && (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
            <FileText className="h-10 w-10 text-muted-foreground/60" />
            <p className="text-sm font-medium">Preview unavailable</p>
            <p className="text-xs text-muted-foreground">
              The signed preview URL has not been issued yet.
            </p>
          </div>
        )}
        {url && isPdf && (
          <iframe
            src={url}
            title={document.originalName}
            className="h-full w-full border-0 bg-white"
          />
        )}
        {url && isImage && (
          <div className="flex h-full items-center justify-center overflow-auto p-4">
            <img
              src={url}
              alt={document.originalName}
              className="max-h-full max-w-full rounded-md shadow"
            />
          </div>
        )}
        {url && !isPdf && !isImage && (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
            <FileText className="h-10 w-10 text-muted-foreground/60" />
            <p className="text-sm font-medium">No inline preview for this file type</p>
            <a href={url} target="_blank" rel="noreferrer" className="text-xs text-primary underline">
              Open externally
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
