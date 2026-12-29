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
 * ************************************************************************************
 * ******************************   TYPES & UTILS   **********************************
 * ************************************************************************************
 *
 * This module contains TypeScript interfaces and utility functions used for:
 * - Vessel and position data (`GeoPoint`, `VesselPosition`, `Pose`, etc.)
 * - Utility functions such as `radToDeg` for angle conversion.
 *
 */

export interface GeoPoint {
  latitude: number;
  longitude: number;
  altitude: number;
}

export interface SensorSummary {
  name: string;
  type: string;
  details?: Record<string, string>;
}

export interface PowerProviderStatus {
  name: string;
  type: string;
  soc: number;
  voltage: number;
}

export interface VesselPowerStatus {
  activeProvider: string;
  providers: PowerProviderStatus[];
}

export interface VesselPosition {
  vesselName: string;
  geoPoint?: GeoPoint;
  pose?: Pose;
  heading?: number;
  sensors?: SensorSummary[];
  power?: VesselPowerStatus | null;
}

export interface Vector3 {
  x: number;
  y: number;
  z: number;
}

export interface Quaternion {
  x: number;
  y: number;
  z: number;
  w: number;
}

export interface Pose {
  position: Vector3;
  orientation: Quaternion;
}

export interface Time {
  sec: number;
  nanosec: number;
}

export interface KeyValue {
  key: string;
  value: string;
}

export const DiagnosticStatusLevel = {
  OK: 0,
  WARN: 1,
  ERROR: 2,
  STALE: 3,
} as const;

// diagnostic_msgs/DiagnosticStatus
export interface DiagnosticStatus {
  level: number;
  name: string;
  message: string;
  hardware_id: string;
  values: KeyValue[];
}

export function radToDeg(radians: number): number {
  return radians * (180 / Math.PI);
}

/**
 * LOTUSim based ROS 2 messages
 */

export interface MASCmd {
  cmdType: 0 | 1 | 2; // CREATE_CMD | DELETE_CMD | MOVE_CMD
  sdfString?: string;
  modelName?: string;
  vesselName?: string;
  entity?: number;
  vesselPosition?: Pose;
  geoPoint?: GeoPoint;
  heading?: number;
}

export interface MASCmdArray {
  cmd: MASCmd[];
}

export interface Thruster {
  name: string;
}

export interface PhysicsInterfaceParams {
  uri: string;
  thrusters: Thruster[];
}

export enum DomainType {
  Surface = 'SURFACE',
  Underwater = 'UNDERWATER',
  Aerial = 'AERIAL',
}

export interface PhysicsDomainConfig {
  domain: DomainType;
  interfaceType: string;
  interfaceParams: PhysicsInterfaceParams;
}

export interface PhysicsInterface {
  initDomain: DomainType;
  domains: PhysicsDomainConfig[];
}

export interface RenderInterface {
  enabled: boolean;
  rendererType: string;
  publishRender?: boolean;
}

export interface DiagnosticLog {
  stamp: Time;
  status: DiagnosticStatus;
}

export interface LogWebSocketMessage {
  type: 'log';
  log: DiagnosticLog;
}

export interface WaypointFollowerInterface {
  enabled: boolean;
  loop: boolean;
  linearAccelLimit: number;
  angularAccelLimit: number;
  angularVelLimit: number;
  mode: string;
  waypoints?: { lat: number; lng: number }[];
  line?: { direction: number; length: number };
  circle?: { radius: number };
}

export class Agent {
  name: string;
  model: string;
  position: GeoPoint;
  heading: number;
  physicsInterface?: PhysicsInterface;
  renderInterface?: RenderInterface;
  waypointInterface?: WaypointFollowerInterface;
  sensors?: VesselSensor[];
  powerProviders?: VesselPowerProvider[];

  constructor(data: {
    name: string;
    model: string;
    position: GeoPoint;
    heading: number;
    physicsInterface?: PhysicsInterface;
    renderInterface?: RenderInterface;
    waypointInterface?: WaypointFollowerInterface;
    sensors?: VesselSensor[];
    powerProviders?: VesselPowerProvider[];
  }) {
    this.name = data.name;
    this.model = data.model;
    this.position = data.position;
    this.heading = data.heading;
    this.physicsInterface = data.physicsInterface;
    this.renderInterface = data.renderInterface;
    this.waypointInterface = data.waypointInterface;
    this.sensors = data.sensors;
    this.powerProviders = data.powerProviders;
  }

  static from(data: {
    name: string;
    model: string;
    position: GeoPoint;
    heading: number;
    physicsInterface?: PhysicsInterface;
    renderInterface?: RenderInterface;
    waypointInterface?: WaypointFollowerInterface;
    sensors?: VesselSensor[];
    powerProviders?: VesselPowerProvider[];
  }): Agent {
    return new Agent(data);
  }

  generateLotusParamXML(): string {
    const esc = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
       .replace(/"/g, '&quot;').replace(/'/g, '&apos;');

    let renderPart = '';
    if (this.renderInterface?.enabled) {
      renderPart = `
      <render_interface>
        <publish_render>${this.renderInterface.publishRender ?? false}</publish_render>
        <renderer_type_name>${esc(this.renderInterface.rendererType)}</renderer_type_name>
      </render_interface>`;
    }

    let physicsPart = '';
    const domains = this.physicsInterface?.domains ?? [];
    if (this.physicsInterface && domains.length > 0) {
      const parts = domains.map((dc) => {
        const mode = dc.domain.toLowerCase();
        const thrusters = (dc.interfaceParams?.thrusters ?? [])
          .map((t, i) => `        <thrusters${i + 1}>${esc(t.name)}</thrusters${i + 1}>`)
          .join('\n');
        return `
        <${mode}>
          <InterfaceType>${esc(dc.interfaceType)}</InterfaceType>
          <uri>${esc(dc.interfaceParams?.uri ?? '')}</uri>
          <thrusters>
    ${thrusters}
          </thrusters>
        </${mode}>`;
      }).join('');
      const initState = this.physicsInterface.initDomain
        ? this.physicsInterface.initDomain.charAt(0) + this.physicsInterface.initDomain.slice(1).toLowerCase()
        : '';
      physicsPart = `
      <physics_engine_interface>${parts}
        <init_state>${esc(initState)}</init_state>
      </physics_engine_interface>`;
    }

    let waypointPart = '';
    const wf = this.waypointInterface;
    if (wf?.enabled) {
      const limits = `
      <loop>${wf.loop}</loop>
      <linear_acceleration_limit>${wf.linearAccelLimit}</linear_acceleration_limit>
      <angular_acceleration_limit>${wf.angularAccelLimit}</angular_acceleration_limit>
      <angular_velocity_limit>${wf.angularVelLimit}</angular_velocity_limit>
    `;
      let follower = '';
      if (wf.mode === 'waypoints' && (wf.waypoints?.length ?? 0) > 0) {
        const wps = wf.waypoints!.map((wp) => `<waypoint>${wp.lat} ${wp.lng}</waypoint>`).join('');
        follower = `<follower>${limits}<waypoints>${wps}</waypoints></follower>`;
      } else if (wf.mode === 'line' && wf.line) {
        follower = `<follower>${limits}<line><direction>${wf.line.direction}</direction><length>${wf.line.length}</length></line></follower>`;
      } else if (wf.mode === 'circle' && wf.circle) {
        follower = `<follower>${limits}<circle><radius>${wf.circle.radius}</radius></circle></follower>`;
      }
      waypointPart = `
      <waypoint_follower>
        ${follower}
      </waypoint_follower>`;
    }
    // Sensors and power providers: copied as plain data with the YAML key names
    const tag = (name: string, value: unknown) => `<${name}>${esc(String(value))}</${name}>`;
    const params = (p?: Record<string, number | boolean | string>) =>
      Object.entries(p ?? {})
        .map(([k, v]) => `<param key="${esc(k)}">${esc(String(v))}</param>`)
        .join('');

    let sensorsPart = '';
    if (this.sensors?.length) {
      sensorsPart = `<sensors>${this.sensors
          .map((s) => {
            let x = `<sensor name="${esc(s.name)}"${s.type ? ` type="${esc(s.type)}"` : ''}>`;
            if (s.enabled !== undefined) x += tag('enabled', s.enabled);
            if (s.always_on !== undefined) x += tag('always_on', s.always_on);
            if (s.update_rate !== undefined) x += tag('update_rate', s.update_rate);
            if (s.lidar_sensor) x += tag('lidar_sensor', s.lidar_sensor);
            if (s.pose) x += tag('pose', s.pose.join(' '));
            if (s.power) x += `<power>${tag('nominal_w', s.power.nominal_w)}${tag('priority', s.power.priority)}</power>`;
            x += params(s.params);
            for (const [group, n] of Object.entries(s.noise ?? {}))
              x += `<noise group="${esc(group)}" mean="${esc(String(n.mean))}" stddev="${esc(String(n.stddev))}"/>`;
            return x + '</sensor>';
          })
          .join('')}</sensors>`;
    }
    let powerPart = '';
    if (this.powerProviders?.length) {
      powerPart = `<power_providers>${this.powerProviders
          .map(
            (p) =>
              `<provider name="${esc(p.name)}"${p.type ? ` type="${esc(p.type)}"` : ''}>` +
              (p.enabled !== undefined ? tag('enabled', p.enabled) : '') +
              params(p.params) +
              '</provider>'
          )
          .join('')}</power_providers>`
    }

    return `<lotus_param>${renderPart}${physicsPart}${waypointPart}${sensorsPart}${powerPart}</lotus_param>`
      .replace(/[\n\r\t]/g, '')
      .replace(/\s{2,}/g, ' ')
      .replace(/>\s+</g, '><')
      .trim();
  }
}

// Main scenario structure
export interface Scenario {
  filename?: string;
  name: string;
  description?: string;
  version?: string;
  author?: string;
  tags?: string[];
  agents: Map<string, Agent>;
  timeOfDay: string;
  date: string;
  referencePosition: GeoPoint;
}

export interface SensorNoise { mean: number; stddev: number }

export interface VesselSensor {
  name: string;
  type: string;
  enabled?: boolean; // false = remove this model sensor
  always_on?: boolean;
  update_rate?: number;
  pose?: number[]; // x y z roll pitch yaw
  lidar_sensor?: string; // radar -> its lidar
  noise?: Record<string, SensorNoise>;
  power?: SensorPower; // power requirements for this sensor
  params?: Record<string, number | boolean>;
}

export interface SensorParamDef { key: string; label: string; unit?: string; default: number | boolean; hidden?: boolean }
export interface SensorCompanionDef { type: string; nameSuffix: string; label: string; defaultUpdateRate: number; params: SensorParamDef[] }
export interface SensorNoiseGroupDef { key: string; label: string; mean: number; stddev: number }
export interface SensorTypeDef {
  type: string; label: string; defaultUpdateRate: number;
  params: SensorParamDef[]; noise?: SensorNoiseGroupDef[]; companion?: SensorCompanionDef;
}

export interface VesselPowerProvider {
  name: string;
  type?: string;
  enabled?: boolean;
  params?: Record<string, number | string>;
}
export interface SensorPower { nominal_w: number; priority: number }
export interface PowerParamDef { key: string; label: string; unit?: string; default: number | string;
  min?: number; max?: number; options?: { value: string; label: string }[] }
export interface PowerTypeDef { type: string; label: string; params: PowerParamDef[] }
export interface LotusimDefaults { sensors: SensorTypeDef[]; sensorPower: SensorPower; powerProviders: PowerTypeDef[] }