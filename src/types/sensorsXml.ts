/*
 * Copyright (c) 2025 Naval Group
 *
 * This program and the accompanying materials are made available under the
 * terms of the Eclipse Public License 2.0 which is available at
 * https://www.eclipse.org/legal/epl-2.0.
 *
 * SPDX-License-Identifier: EPL-2.0
 */

/*
 * Writes the sensors of a vessel as the <sensors> block of its <lotus_param>,
 * for vessels added live from the map.
 * It knows nothing about sensor types or defaults. LOTUSim (SensorBuilder) validates
 * them and builds the SDF.
 */

import type { VesselSensor } from "./index";

const esc = (s: unknown): string =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const TAG_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;
const SCALARS = ['enabled', 'always_on', 'update_rate', 'lidar_sensor'] as const;

export const buildSensorsXml = (sensors: VesselSensor[] | undefined): string => {
  if (!sensors || sensors.length === 0) return '';
  const parts = sensors.map((s) => {
    let xml = `<sensor name="${esc(s.name)}"${s.type ? ` type="${esc(s.type)}"` : ''}>`;
    for (const key of SCALARS) {
      if (s[key] !== undefined) xml += `<${key}>${esc(s[key])}</${key}>`;
    }
    if (s.pose) xml += `<pose>${esc(s.pose.join(' '))}</pose>`;
    for (const [key, value] of Object.entries(s.params ?? {})) {
      if (TAG_RE.test(key)) xml += `<param key="${esc(key)}">${esc(value)}</param>`;
    }
    for (const [group, n] of Object.entries(s.noise ?? {})) {
      xml += `<noise group="${esc(group)}" mean="${esc(n.mean)}" stddev="${esc(n.stddev)}"/>`;
    }
    return xml + '</sensor>';
  });
  return `<sensors>${parts.join('')}</sensors>`;
};