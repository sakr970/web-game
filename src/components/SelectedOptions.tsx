import { useEffect, useState } from "react";
import { CONFIG } from "../constants";

const DEFAULT_SIZE = CONFIG.FONT_SIZE_DEFAULT;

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
