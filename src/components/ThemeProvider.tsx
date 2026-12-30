"use client";

import { createContext, useCallback, useContext, useEffect, useSyncExternalStore } from "react";
import { loadSessionToken, loadTheme, saveSessionToken, saveTheme } from "@/lib/storage";

interface AppContextValue {
  theme: "dark" | "light";
  toggleTheme: () => void;
  githubToken: string;
  setGithubToken: (token: string) => void;
}

const AppContext = createContext<AppContextValue>({
  theme: "light",
  toggleTheme: () => {},
  githubToken: "",
  setGithubToken: () => {},
});

const listeners = new Set<() => void>();
function emit() {
  for (const fn of listeners) fn();
}
function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useSyncExternalStore(subscribe, loadTheme, () => "light" as const);
  const githubToken = useSyncExternalStore(subscribe, loadSessionToken, () => "");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    const next = loadTheme() === "dark" ? "light" : "dark";
    saveTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    emit();
  }, []);

  const setGithubToken = useCallback((token: string) => {
    saveSessionToken(token);
    emit();
  }, []);

  return (
    <AppContext.Provider value={{ theme, toggleTheme, githubToken, setGithubToken }}>
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  return useContext(AppContext);
}
