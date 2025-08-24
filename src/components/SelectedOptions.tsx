import { useEffect, useState } from "react";

const DEFAULT_SIZE = parseInt(import.meta.env.VITE_FONT_SIZE_DEFAULT) || 20;

export function SelectedOptions({ children }: { children: React.ReactNode }) {
  const [fontSize] = useState(() => {
    const stored = localStorage.getItem("fontSize");
    return stored ? parseInt(stored, 10) : DEFAULT_SIZE;
  });
  useEffect(() => {
    document.documentElement.style.setProperty('--global-font-size', `${fontSize}px`);
  }, [fontSize]);

  return (
    <>
      {children}
    </>
  );
}
