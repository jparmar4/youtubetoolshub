"use client";

import { useEffect } from "react";

export default function LocaleDocumentSync({ lang }: { lang: string }) {
  useEffect(() => {
    const previous = document.documentElement.lang || "en";
    document.documentElement.lang = lang;
    return () => {
      document.documentElement.lang = previous;
    };
  }, [lang]);

  return null;
}
