/*
 * Copyright (c) 2025 Naval Group
 *
 * This program and the accompanying materials are made available under the
 * terms of the Eclipse Public License 2.0 which is available at
 * https://www.eclipse.org/legal/epl-2.0.
 *
 * SPDX-License-Identifier: EPL-2.0
 */
import { VesselSensor } from '../../../types';

// kept out of VesselSensorsSection.tsx so that file only exports a component (for fast refresh)

const DEFAULT_SUFFIX = '_lidar';
const NAME_RE = /^[A-Za-z_][A-Za-z0-9_-]*$/;

export const DEFAULT_SENSOR_POWER = { nominal_w: 4.0, priority: 3 };
export const normaliseSensorName = (name: string) => name.trim().toLowerCase();

// the lidar a radar needs
export interface DraftLidar {
  type: string;
  nameSuffix: string;
  update_rate: number;
  params: Record<string, number | boolean>;
}

// a sensor in the dialog. `fromModel` sensors already exist in the model's SDF
export type DraftSensor = VesselSensor & {
  fromModel?: boolean;
  // read-only values found in the model's SDF (only for `fromModel` sensors).
  details?: Record<string, string>;
  lidar?: DraftLidar; // radar only
};

// names of all sensors in the dialog, including the lidars that are added with radars
export const allSensorNames = (s: DraftSensor): string[] => s.lidar ? [s.name, s.name + s.lidar.nameSuffix] : [s.name];

export const sensorNameError = (sensor: DraftSensor, all: DraftSensor[]): string | undefined => {
  if (!sensor.name.trim()) return 'Name is required';
  if (!NAME_RE.test(sensor.name)) return 'Use letters, digits, _ or - (no spaces)';
  const counts = new Map<string, number>();
  for (const s of all) {
    for (const n of allSensorNames(s)) {
      const key = normaliseSensorName(n);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return allSensorNames(sensor).some((n) => (counts.get(normaliseSensorName(n)) ?? 0) > 1)
    ? 'Sensor name already used'
    : undefined;
};

// message to show/block saving when a sensor name is empty/ duplicated
export const getSensorsError = (sensors: DraftSensor[]): string | undefined =>
  sensors.some((s) => sensorNameError(s, sensors)) ? 'Sensor names must be valid and unique' : undefined;

// sensors as they will be written to the vessel's SDF (lidars are added with radars)
// withPower = power section is enabled when a power provider is present
export const draftToEntries = (sensors: DraftSensor[], withPower = false): VesselSensor[] => {
  const entries: VesselSensor[] = [];
  for (const s of sensors) {
    if (s.fromModel) {
      // a sensor of the model is only written when it is removed from this vessel
      if (s.enabled === false) entries.push({ name: s.name, type: s.type, enabled: false });
      continue;
    }
    const entry: VesselSensor = {
      name: s.name,
      type: s.type,
      update_rate: s.update_rate,
      pose: s.pose ? [...s.pose] : undefined,
    };
    if (s.lidar) entry.lidar_sensor = s.name + s.lidar.nameSuffix;
    else if (s.lidar_sensor) entry.lidar_sensor = s.lidar_sensor;
    if (s.params && Object.keys(s.params).length > 0) entry.params = s.params;
    if (s.noise) entry.noise = s.noise;
    if (withPower && s.power) entry.power = { ...s.power };
    entries.push(entry);

    if (s.lidar) {
      entries.push({
        name: s.name + s.lidar.nameSuffix,
        type: s.lidar.type,
        update_rate: s.lidar.update_rate,
        pose: s.pose ? [...s.pose] : undefined,
        params: { ...s.lidar.params },
      });
    }
  }
  return entries;
};

// a radar and its associated lidar are shown as one sin the UI to fill params
export const entriesToDraft = (entries: VesselSensor[] | undefined): DraftSensor[] => {
  const list = entries ?? [];
  const lidars = new Map(
    list.filter((e) => e.type === 'gpu_lidar' && e.enabled !== false).map((e) => [e.name, e])
  );
  const folded = new Set<string>();
  const out: DraftSensor[] = [];

  for (const e of list) {
    // A sensor of the model, turned off. Scenarios saved before `enabled` existed wrote
    // `always_on: false` (without an update rate) for it.
    const legacyOff = e.always_on === false && e.update_rate === undefined;
    if (e.enabled === false || legacyOff) {
      out.push({ name: e.name, type: e.type, enabled: false, fromModel: true });
      continue;
    }
    const lidar = e.type === 'radar' && e.lidar_sensor ? lidars.get(e.lidar_sensor) : undefined;
    if (lidar) {
      folded.add(lidar.name);
      out.push({
        ...e,
        lidar_sensor: undefined,
        lidar: {
          type: lidar.type ?? 'gpu_lidar',
          nameSuffix: lidar.name.startsWith(e.name) ? lidar.name.slice(e.name.length) : DEFAULT_SUFFIX,
          update_rate: lidar.update_rate ?? 10,
          params: { ...lidar.params },
        },
      });
    } else {
      out.push({ ...e });
    }
  }
  return out.filter((s) => !folded.has(s.name));
};