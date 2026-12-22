// src/components/forms/CalendlyEmbed.tsx
"use client";

import { useEffect } from "react";

const WIDGET_JS = "https://assets.calendly.com/assets/external/widget.js";
const WIDGET_CSS = "https://assets.calendly.com/assets/external/widget.css";

declare global {
  interface Window {
    Calendly?: { initInlineWidgets: () => void };
  }
}

export function CalendlyEmbed({ url }: { url: string }) {
  useEffect(() => {
    if (!document.querySelector(`link[href="${WIDGET_CSS}"]`)) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = WIDGET_CSS;
      document.head.appendChild(link);
    }

    const existing = document.querySelector<HTMLScriptElement>(`script[src="${WIDGET_JS}"]`);
    if (existing) {
      window.Calendly?.initInlineWidgets();
      return;
    }
    const script = document.createElement("script");
    script.src = WIDGET_JS;
    script.async = true;
    document.body.appendChild(script);
  }, []);

  return (
    <div className="rounded-2xl bg-white border border-gray-100 shadow-sm overflow-hidden">
      <div
        className="calendly-inline-widget"
        data-url={`${url}?hide_gdpr_banner=1`}
        style={{ minWidth: "320px", height: "720px" }}
      />
    </div>
  );
}
