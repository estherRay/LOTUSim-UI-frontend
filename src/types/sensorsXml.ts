/*
 * Copyright (c) 2025 Naval Group
 *
 * This program and the accompanying materials are made available under the
 * terms of the Eclipse Public License 2.0 which is available at
 * https://www.eclipse.org/legal/epl-2.0.
 *
 * SPDX-License-Identifier: EPL-2.0
 */

/**
 * Builds the <sensors> block that goes inside the <lotus_param> of a spawn command for vessels
 * spawned from the UI. LOTUSim's EntitySpawner applies it to the model's SDF:
 *
 * - { name, alwaysOn: false } (no updateRate)  -> OVERRIDE of a sensor the model already has
 * - full sensor config                         -> a NEW sensor added to the model
 *
 * A radar needs a lidar: adding a radar also adds a lidar sensor next to it. @WORLD@, @VESSEL@ and @LINK@
 * are filled in by the EntitySpawner, which knows the simulation's world name, the final
 * vessel name and the link.
 *
 * Sensor types must match lotusim_sensor_plugin.cpp (see sensor-catalog.ts)!!
 */
import type { VesselSensor as SensorConfig, SensorNoise as SensorNoiseConfig } from "./index";

// Settings of the lidar that is added with every radar
const LIDAR = {
  samples: 360,
  minAngle: -3.14159,
  maxAngle: 3.14159,
  verticalAngle: 0.2618,
  rangeResolution: 0.01,
  noiseStddev: 0.01,
  minUpdateRate: 10,
  defaultMinRange: 5.0,
  defaultMaxRange: 100.0,
};

const SUPPORTED_TYPES = new Set(["imu", "ais", "subsea_pressure", "radar", "sector_scanner"]);

const NAME_RE = /^[A-Za-z_][A-Za-z0-9_-]*$/;
const TAG_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

const num = (n: number, what: string): string => {
  if (typeof n !== "number" || !Number.isFinite(n)) throw new Error(`${what} must be a number`);
  return String(n);
};

const isOverride = (s: SensorConfig) => s.updateRate === undefined;

const poseText = (s: SensorConfig): string => {
  const pose = s.pose ?? [0, 0, 0, 0, 0, 0];
  if (pose.length !== 6) throw new Error(`Sensor '${s.name}': pose must have 6 values`);
  return pose.map((v) => num(v, `Sensor '${s.name}': pose value`)).join(" ");
};

const gaussianNoise = (n: SensorNoiseConfig, what: string) =>
  `<noise type="gaussian"><mean>${num(n.mean, what)}</mean><stddev>${num(n.stddev, what)}</stddev></noise>`;

// <imu> noise has one element per axis
const imuNoiseXml = (s: SensorConfig): string => {
  const group = (tag: string, n?: SensorNoiseConfig) =>
    n
      ? `<${tag}>${["x", "y", "z"]
          .map((a) => `<${a}>${gaussianNoise(n, `Sensor '${s.name}': ${tag} noise`)}</${a}>`)
          .join("")}</${tag}>`
      : "";
  const inner =
    group("angular_velocity", s.noise?.angular_velocity) +
    group("linear_acceleration", s.noise?.linear_acceleration);
  return inner ? `<imu>${inner}</imu>` : "";
};

const noiseXml = (s: SensorConfig): string => {
  if (!s.noise) return "";
  if (s.type === "imu") return imuNoiseXml(s);
  // subsea_pressure reads <pressure><noise>, like Gazebo's air pressure sensor
  if (s.type === "subsea_pressure" && s.noise.measurement)
    return `<pressure>${gaussianNoise(s.noise.measurement, `Sensor '${s.name}': noise`)}</pressure>`;
  return "";
};

const paramsXml = (s: SensorConfig): string =>
  Object.entries(s.params ?? {})
    .map(([key, value]) => {
      if (!TAG_RE.test(key)) throw new Error(`Sensor '${s.name}': invalid parameter name '${key}'`);
      return `<${key}>${num(value, `Sensor '${s.name}': ${key}`)}</${key}>`;
    })
    .join("");

const lidarName = (radar: SensorConfig) => `${radar.name}_lidar`;

const lidarXml = (radar: SensorConfig): string => {
  const min = radar.params?.min_range ?? LIDAR.defaultMinRange;
  const max = radar.params?.max_range ?? LIDAR.defaultMaxRange;
  const rate = Math.max(LIDAR.minUpdateRate, radar.updateRate!);
  return (
    `<sensor name="${lidarName(radar)}" type="gpu_lidar">` +
    `<pose>${poseText(radar)}</pose>` +
    `<always_on>true</always_on><update_rate>${rate}</update_rate><visualize>true</visualize>` +
    `<ray><scan>` +
    `<horizontal><samples>${LIDAR.samples}</samples><resolution>1</resolution>` +
    `<min_angle>${LIDAR.minAngle}</min_angle><max_angle>${LIDAR.maxAngle}</max_angle></horizontal>` +
    `<vertical><samples>1</samples>` +
    `<min_angle>${LIDAR.verticalAngle}</min_angle><max_angle>${LIDAR.verticalAngle}</max_angle></vertical>` +
    `</scan><range><min>${min}</min><max>${max}</max><resolution>${LIDAR.rangeResolution}</resolution></range>` +
    `<noise><type>gaussian</type><mean>0.0</mean><stddev>${LIDAR.noiseStddev}</stddev></noise>` +
    `</ray></sensor>`
  );
};

const overrideXml = (s: SensorConfig): string =>
  `<sensor name="${s.name}">` +
  (s.alwaysOn !== undefined ? `<always_on>${s.alwaysOn}</always_on>` : "") +
  `</sensor>`;

const addedXml = (s: SensorConfig): string => {
  const radarTopic =
    s.type === "radar"
      ? `<lidar_gz_topic>world/@WORLD@/model/@VESSEL@/link/@LINK@/sensor/${lidarName(s)}/scan/points</lidar_gz_topic>`
      : "";
  const sensor =
    `<sensor name="${s.name}" type="custom" gz:type="${s.type}">` +
    `<always_on>true</always_on>` +
    `<update_rate>${num(s.updateRate!, `Sensor '${s.name}': update rate`)}</update_rate>` +
    `<pose>${poseText(s)}</pose>` +
    paramsXml(s) +
    noiseXml(s) +
    radarTopic +
    `</sensor>`;
  return s.type === "radar" ? sensor + lidarXml(s) : sensor;
};

export function buildSensorsXml(sensors: SensorConfig[] | undefined): string {
  if (!sensors || sensors.length === 0) return "";

  const names = new Set<string>();
  const claim = (name: string) => {
    if (names.has(name)) throw new Error(`Duplicate sensor name '${name}'`);
    names.add(name);
  };

  const parts = sensors.map((s) => {
    if (!NAME_RE.test(s.name)) {
      throw new Error(
        `Invalid sensor name '${s.name}': use letters, digits, '_' or '-', starting with a letter or '_'`
      );
    }
    claim(s.name);
    if (isOverride(s)) return overrideXml(s);
    if (!SUPPORTED_TYPES.has(s.type)) {
      throw new Error(`Sensor '${s.name}': unsupported sensor type '${s.type}'`);
    }
    if (s.type === "radar") claim(lidarName(s));
    return addedXml(s);
  });

  return `<sensors>${parts.join("")}</sensors>`;
}