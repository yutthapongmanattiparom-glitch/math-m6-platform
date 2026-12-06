import { ExternalLink, ShieldAlert } from "lucide-react";
import { validateAndNormalizeEmbedUrl } from "@/lib/security/embed-url";

interface SafeEmbedFrameProps {
  url: string;
  title: string;
  className?: string;
}

export function SafeEmbedFrame({ url, title, className }: SafeEmbedFrameProps) {
  const result = validateAndNormalizeEmbedUrl(url);

  if (!result.valid || !result.embedUrl) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        <ShieldAlert className="h-4 w-4 shrink-0" />
        <span>
          ไม่สามารถแสดงสื่อภายนอกได้ เนื่องจากโดเมนไม่อยู่ในรายการที่ปลอดภัย
        </span>
      </div>
    );
  }

  return (
    <div className={className}>
      <div className="aspect-video w-full overflow-hidden rounded-xl border bg-slate-100">
        <iframe
          src={result.embedUrl}
          title={title}
          className="h-full w-full border-0"
          sandbox="allow-scripts allow-same-origin allow-popups allow-presentation"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
          loading="lazy"
        />
      </div>
      <div className="mt-2 flex justify-end">
        <a
          href={result.embedUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary hover:underline"
        >
          <span>เปิดสื่อในแท็บใหม่</span>
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
}
