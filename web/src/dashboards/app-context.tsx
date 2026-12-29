// Dashboard context: the env choices from the URL plus the payload they select.
import React, { createContext, useContext } from "react";
// @ts-expect-error jsx module
import { useScaleData } from "./data-utils.jsx";

export type ScenarioId = "healthy" | "current" | "crisis";
export type ThemeId = "teal" | "violet" | "rose" | "sky" | "amber";
export type DensityId = "compact" | "cozy" | "spacious";

type DashCtx = {
  scenario: ScenarioId;
  theme: ThemeId;
  density: DensityId;
  vintage?: string;
  data: any;
  loading: boolean;
  err: string | null;
  meta: any;
  refresh: () => void;
};

const Ctx = createContext<DashCtx | null>(null);

export function DashProvider({
  scenario,
  theme,
  density,
  vintage,
  children,
}: {
  scenario: ScenarioId;
  theme: ThemeId;
  density: DensityId;
  vintage?: string;
  children: React.ReactNode;
}) {
  const { data, err, loading, meta, refresh } = useScaleData(scenario, vintage);
  return (
    <Ctx.Provider value={{ scenario, theme, density, vintage, data, loading, err, meta, refresh }}>
      {children}
    </Ctx.Provider>
  );
}

export function useDash(): DashCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error("useDash must be used inside DashProvider");
  return v;
}
