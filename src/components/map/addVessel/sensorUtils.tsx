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

// Kept out of VesselSensorsSection.tsx so that file only exports a component (Fast Refresh).

/** A sensor in the dialog. `fromModel` sensors already exist in the model's SDF. */
export type DraftSensor = VesselSensor & {
  fromModel?: boolean;
  /** Read-only values found in the model's SDF (only for `fromModel` sensors). */
  details?: Record<string, string>;
};

export const normalizeSensorName = (name: string) => name.trim().toLowerCase();

export const sensorNameError = (sensor: DraftSensor, all: DraftSensor[]): string | undefined => {
  if (!sensor.name.trim()) return 'Name is required';
  const count = all.filter((s) => normalizeSensorName(s.name) === normalizeSensorName(sensor.name)).length;
  return count > 1 ? 'Sensor name already used' : undefined;
};

/** Message to show/block saving when a sensor name is empty or duplicated. */
export const getSensorsError = (sensors: DraftSensor[]): string | undefined =>
  sensors.some((s) => sensorNameError(s, sensors)) ? 'Sensor names must be unique' : undefined;
