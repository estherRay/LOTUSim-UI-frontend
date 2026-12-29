/*
 * Copyright (c) 2026 Naval Group
 *
 * This program and the accompanying materials are made available under the
 * terms of the Eclipse Public License 2.0 which is available at
 * https://www.eclipse.org/legal/epl-2.0.
 *
 * SPDX-License-Identifier: EPL-2.0
 */
import { PowerTypeDef, VesselPowerProvider } from '../../../types';

export type PowerProviderType = string;

// a power provider in the dialog. `fromModel` power sources already exist in the model's SDF
export type DraftPowerProvider = VesselPowerProvider & {
  fromModel?: boolean;
  // read-only values found in the model's SDF (only for `fromModel` providers)
  details?: Record<string, string>;
};

const NAME_RE = /^[A-Za-z_][A-Za-z0-9_-]*$/;

export const normalizePowerName = (name: string) => name.trim().toLowerCase();

export const createProvider = (
  def: PowerTypeDef,
  existing: DraftPowerProvider[]
): DraftPowerProvider => {
  const type = def.type;
  const taken = new Set(existing.map((p) => normalizePowerName(p.name)));
  let name: string = type;
  let i = 2;
  while (taken.has(normalizePowerName(name))) name = `${type}_${i++}`;
  return {
    name,
    type,
    params: Object.fromEntries(def.params.map((p) => [p.key, p.default as number | string])),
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

export const providerParamError = (p: DraftPowerProvider, types: PowerTypeDef[]): string | undefined => {
  if (p.fromModel || !p.type) return undefined;
  for (const def of types.find((t) => t.type === p.type)?.params ?? []) {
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
export const getPowerError = (providers: DraftPowerProvider[], types: PowerTypeDef[]): string | undefined => {
  if (providers.some((p) => providerNameError(p, providers))) return 'Power provider names must be valid and unique';
  return providers.map((p) => providerParamError(p, types)).find(Boolean);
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