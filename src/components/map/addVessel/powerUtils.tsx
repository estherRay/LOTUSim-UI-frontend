/*
 * Copyright (c) 2025 Naval Group
 *
 * This program and the accompanying materials are made available under the
 * terms of the Eclipse Public License 2.0 which is available at
 * https://www.eclipse.org/legal/epl-2.0.
 *
 * SPDX-License-Identifier: EPL-2.0
 */
import { VesselPowerProvider } from '../../../types';

export type PowerProviderType = 'simple_battery' | 'simple_generator' | 'rpm_generator';

// a power provider in the dialog. `fromModel` power sources already exist in the model's SDF
export type DraftPowerProvider = VesselPowerProvider & {
  fromModel?: boolean;
  // read-only values found in the model's SDF (only for `fromModel` providers)
  details?: Record<string, string>;
};

export interface PowerParamDef {
  key: string;
  label: string;
  unit?: string;
  default: number | string;
  min?: number;
  max?: number;
  options?: { value: string; label: string }[];
}

export const FUEL_TYPES = [
  { value: 'diesel', label: 'Diesel' },
  { value: 'gasoline', label: 'Gasoline' },
  { value: 'hydrogen', label: 'Hydrogen' },
  { value: 'lng', label: 'Liquefied Natural Gas (LNG)' },
  { value: 'methanol', label: 'Methanol' },
];

const GENERATOR_PARAMS: PowerParamDef[] = [
  { key: 'fuel_type', label: 'Fuel type', default: 'diesel', options: FUEL_TYPES },
  { key: 'fuel_capacity', label: 'Fuel capacity', default: 100, min: 0 },
  { key: 'fuel_level_start', label: 'Initial fuel level', default: 100, min: 0 },
  { key: 'rated_output_w', label: 'Rated output', unit: 'W', default: 1000, min: 0 },
  { key: 'efficiency', label: 'Efficiency (0 to 1)', default: 0.5, min: 0, max: 1 },
  { key: 'voltage_nominal', label: 'Nominal voltage', unit: 'V', default: 48, min: 0 },
];

// types a provider can have with the parameters needed
export const POWER_TYPES: Record<PowerProviderType, { label: string; params: PowerParamDef[] }> = {
  simple_battery: {
    label: 'Simple Battery',
    params: [
      { key: 'capacity_ah', label: 'Capacity', unit: 'Ah', default: 100, min: 0 },
      { key: 'initial_soc', label: 'Initial state of charge (0 to 1)', default: 0.95, min: 0, max: 1 },
      { key: 'voltage_min', label: 'Minimum voltage', unit: 'V', default: 6, min: 0 },
      { key: 'voltage_nominal', label: 'Nominal voltage', unit: 'V', default: 12, min: 0 },
    ],
  },
  simple_generator: { label: 'Simple Generator', params: GENERATOR_PARAMS },
  rpm_generator: {
    label: 'RPM Generator',
    params: [
      ...GENERATOR_PARAMS.slice(0, 4),
      { key: 'rated_rpm', label: 'Rated speed', unit: 'rpm', default: 2000, min: 0 },
      ...GENERATOR_PARAMS.slice(4),
    ],
  },
};

const NAME_RE = /^[A-Za-z_][A-Za-z0-9_-]*$/;

export const normalizePowerName = (name: string) => name.trim().toLowerCase();

export const createProvider = (type: PowerProviderType, existing: DraftPowerProvider[]): DraftPowerProvider => {
  const taken = new Set(existing.map((p) => normalizePowerName(p.name)));
  let name: string = type;
  let i = 2;
  while (taken.has(normalizePowerName(name))) name = `${type}_${i++}`;
  return {
    name,
    type,
    params: Object.fromEntries(POWER_TYPES[type].params.map((p) => [p.key, p.default])),
  };
};

export const isActiveProvider = (p: DraftPowerProvider) => !(p.fromModel && p.enabled === false);

// need at least one battery or generator: sensors can then draw power
export const hasActiveProvider = (providers: DraftPowerProvider[]) => providers.some(isActiveProvider);

export const providerNameError = (p: DraftPowerProvider, all: DraftPowerProvider[]): string | undefined => {
  if (!p.name.trim()) return 'Name is required';
  if (!NAME_RE.test(p.name)) return 'Use letters, digits, _ or - (no spaces)';
  const same = all.filter((o) => normalizePowerName(o.name) === normalizePowerName(p.name));
  return same.length > 1 ? 'Provider name already used' : undefined;
};

export const providerParamError = (p: DraftPowerProvider): string | undefined => {
  if (p.fromModel || !p.type) return undefined;
  for (const def of POWER_TYPES[p.type as PowerProviderType]?.params ?? []) {
    const v = p.params?.[def.key];
    if (typeof def.default === 'number') {
      if (typeof v !== 'number' || isNaN(v)) return `${def.label} is required`;
      if (def.min !== undefined && v < def.min) return `${def.label} must be at least ${def.min}`;
      if (def.max !== undefined && v > def.max) return `${def.label} must be at most ${def.max}`;
    } else if (!v) {
      return `${def.label} is required`;
    }
  }
  return undefined;
};

// message to show when a provider is invalid
export const getPowerError = (providers: DraftPowerProvider[]): string | undefined => {
  if (providers.some((p) => providerNameError(p, providers))) return 'Power provider names must be valid and unique';
  return providers.map(providerParamError).find(Boolean);
};

// providers as they are written in the scenario
export const draftToPowerEntries = (providers: DraftPowerProvider[]): VesselPowerProvider[] =>
  providers.flatMap((p) : VesselPowerProvider[] => {
    if (p.fromModel) return p.enabled === false ? [{ name: p.name, type: p.type, enabled: false }] : [];
    return [{ name: p.name, type: p.type, params: { ...p.params } }];
  });

export const entriesToPowerDraft = (entries: VesselPowerProvider[] | undefined): DraftPowerProvider[] =>
  (entries ?? []).map((e) =>
    e.enabled === false
      ? { name: e.name, type: e.type, enabled: false, fromModel: true }
      : { ...e, params: { ...e.params } }
  );