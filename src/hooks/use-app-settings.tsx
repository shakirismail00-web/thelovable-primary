import * as React from "react";

export type ThemeId = "amber" | "blue" | "emerald" | "crimson" | "violet" | "cyan";

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  tagline: string;
  primary: string;
  gradient: string;
}

export const THEMES: ThemeMeta[] = [
  { id: "amber",   name: "Amber Command",    tagline: "Luxury logistics · Executive ops",  primary: "#F5A623", gradient: "linear-gradient(135deg,#F5A623,#FF8C42)" },
  { id: "blue",    name: "Electric Blue",    tagline: "Modern tech · Futuristic dispatch", primary: "#3B82F6", gradient: "linear-gradient(135deg,#3B82F6,#6366F1)" },
  { id: "emerald", name: "Emerald Velocity", tagline: "Fleet intelligence · Analytics",    primary: "#10B981", gradient: "linear-gradient(135deg,#10B981,#059669)" },
  { id: "crimson", name: "Crimson Elite",    tagline: "High-performance control",          primary: "#EF4444", gradient: "linear-gradient(135deg,#EF4444,#DC2626)" },
  { id: "violet",  name: "Neon Purple",      tagline: "Futuristic enterprise SaaS",        primary: "#8B5CF6", gradient: "linear-gradient(135deg,#8B5CF6,#7C3AED)" },
  { id: "cyan",    name: "Arctic Cyan",      tagline: "Clean advanced logistics",          primary: "#06B6D4", gradient: "linear-gradient(135deg,#06B6D4,#0EA5E9)" },
];

export interface AppSettings {
  theme: ThemeId;
  density: "comfortable" | "compact";
  defaultLanding: "/dashboard" | "/loads" | "/shipments" | "/invoices";
  dateFormat: "US" | "ISO" | "EU";
  timezone: string;
  currency: "USD" | "EUR" | "GBP" | "CAD" | "MXN";
  units: "imperial" | "metric";
  language: "en" | "es" | "fr";
  notifEmail: boolean;
  notifInApp: boolean;
  notifSMS: boolean;
  notifOverdue: boolean;
  notifShipment: boolean;
  notifExpense: boolean;
  autoSave: boolean;
  dashboardRefreshSec: number;
}

const DEFAULTS: AppSettings = {
  theme: "amber",
  density: "comfortable",
  defaultLanding: "/dashboard",
  dateFormat: "US",
  timezone: "America/New_York",
  currency: "USD",
  units: "imperial",
  language: "en",
  notifEmail: true,
  notifInApp: true,
  notifSMS: false,
  notifOverdue: true,
  notifShipment: true,
  notifExpense: true,
  autoSave: true,
  dashboardRefreshSec: 30,
};

const STORAGE_KEY = "stellarship.settings.v1";

type Ctx = {
  settings: AppSettings;
  set: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  reset: () => void;
};

const AppSettingsContext = React.createContext<Ctx | null>(null);

function applyTheme(theme: ThemeId) {
  if (typeof document === "undefined") return;
  const html = document.documentElement;
  ["theme-amber", "theme-blue", "theme-emerald", "theme-crimson", "theme-violet", "theme-cyan"]
    .forEach((c) => html.classList.remove(c));
  if (theme !== "amber") html.classList.add(`theme-${theme}`);
}

export function AppSettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = React.useState<AppSettings>(() => {
    if (typeof window === "undefined") return DEFAULTS;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return DEFAULTS;
      return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<AppSettings>) };
    } catch {
      return DEFAULTS;
    }
  });

  React.useEffect(() => { applyTheme(settings.theme); }, [settings.theme]);
  React.useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch {}
  }, [settings]);

  const value: Ctx = React.useMemo(() => ({
    settings,
    set: (key, value) => setSettings((s) => ({ ...s, [key]: value })),
    reset: () => setSettings(DEFAULTS),
  }), [settings]);

  return <AppSettingsContext.Provider value={value}>{children}</AppSettingsContext.Provider>;
}

export function useAppSettings() {
  const ctx = React.useContext(AppSettingsContext);
  if (!ctx) throw new Error("useAppSettings must be used inside AppSettingsProvider");
  return ctx;
}
