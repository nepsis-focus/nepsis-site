import React, { useEffect } from "react";

export default function StaticPage({ markup, scripts = [] }) {
  useEffect(() => {
    let cancelled = false;
    const load = (index) => {
      if (cancelled || index >= scripts.length) return;
      const existing = document.querySelector(`script[data-react-page="${scripts[index]}"]`);
      if (existing) {
        load(index + 1);
        return;
      }
      const script = document.createElement("script");
      script.src = scripts[index];
      script.dataset.reactPage = scripts[index];
      script.onload = () => load(index + 1);
      script.onerror = () => load(index + 1);
      document.body.appendChild(script);
    };
    load(0);
    return () => {
      cancelled = true;
    };
  }, [scripts]);

  return <div dangerouslySetInnerHTML={{ __html: markup }} />;
}
