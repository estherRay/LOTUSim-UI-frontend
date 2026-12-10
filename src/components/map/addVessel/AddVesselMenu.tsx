/*
 * Copyright (c) 2025 Naval Group
 *
 * This program and the accompanying materials are made available under the
 * terms of the Eclipse Public License 2.0 which is available at
 * https://www.eclipse.org/legal/epl-2.0.
 *
 * SPDX-License-Identifier: EPL-2.0
 */
import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  Button,
  TextField,
  MenuItem,
  Select,
  InputLabel,
  FormControl,
  FormHelperText,
  Box,
  Typography,
  FormGroup,
  SelectChangeEvent,
} from '@mui/material';
import Grid from '@mui/material/Grid2';
import {
  Agent,
  DomainType,
  GeoPoint,
  VesselPosition,
  PhysicsInterface,
  RenderInterface,
  WaypointFollowerInterface,
  SensorTypeDef,
} from '../../../types';
import { listModelPower, listModels, listModelSensors, listSensorCatalog } from '../../../services/api';
import { PhysicsMode, PhysicsModeConfig, PhysicsConfig, PhysicsModes } from './generateLotusParamXML';
import { VesselRenderingSection } from './VesselRenderingSection';
import { VesselPhysicsSection, XDYN_WEBSOCKET, XDYN_DEFAULTS, UNDERWATER_BELOW, AERIAL_ABOVE } from './VesselPhysicsSection';
import { VesselWaypointSection, WAYPOINT_DEFAULTS } from './VesselWaypointSection';
import { VesselPowerSection } from './VesselPowerSection';
import { DraftPowerProvider, draftToPowerEntries, entriesToPowerDraft, getPowerError, hasActiveProvider } from './powerUtils';
import { VesselSensorsSection } from './VesselSensorsSection';
import { DraftSensor, getSensorsError, draftToEntries, entriesToDraft } from './sensorUtils';

type AgentDraft = {
  name: string;
  model: string;
  position: GeoPoint;
  heading: number;
  physicsInterface?: PhysicsInterface;
  renderInterface?: RenderInterface;
  waypointInterface?: WaypointFollowerInterface;
  sensors: DraftSensor[];
  power?: DraftPowerProvider[];
};

type PositionField = keyof GeoPoint | 'heading';
type PositionText = Record<PositionField, string>;
const POSITION_FIELDS: PositionField[] = ['latitude', 'longitude', 'altitude', 'heading'];

const MAX_DECIMALS = 4;
const NUMBER_INPUT_RE = /^-?\d*\.?\d*$/; //to validate input

const roundToMaxDecimals = (n: number) => Number(n.toFixed(MAX_DECIMALS));

const toNumber = (text: string) => {
  const n = parseFloat(text);
  return isNaN(n) ? 0 : n;
};

const NAME_TAKEN_MESSAGE = 'Vessel name already taken, choose something else';
const normalizeName = (name: string) => name.trim().toLowerCase();

const domainFromAltitude = (altitude: number): DomainType =>
  altitude < UNDERWATER_BELOW
    ? DomainType.Underwater
    : altitude > AERIAL_ABOVE
      ? DomainType.Aerial
      : DomainType.Surface;

const domainLabel = (d: DomainType) => d.charAt(0) + d.slice(1).toLowerCase();

// initial domain selection logic: if only one domain is enabled, use that; if multiple are enabled,
// pick based on altitude; if none are enabled, default to Surface
const pickInitDomain = (enabled: DomainType[], altitude: number, current?: DomainType): DomainType => {
  if (enabled.length === 0) return current ?? DomainType.Surface;
  if (enabled.length === 1) return enabled[0];
  const expected = domainFromAltitude(altitude);
  if (enabled.includes(expected)) return expected;
  return current && enabled.includes(current) ? current : enabled[0];
};

const InputField = ({
  label,
  value,
  onChange,
  error,
  helperText,
}: {
  label: string;
  value: string | number;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  error?: boolean;
  helperText?: string;
}) => (
  <TextField
    label={label}
    variant="outlined"
    value={value}
    onChange={onChange}
    fullWidth
    sx={{ mb: 2 }}
    error={error}
    helperText={helperText}
  />
);

const SelectField = ({
  label,
  value,
  onChange,
  options,
  error,
  helperText,
}: {
  label: string;
  value: string;
  onChange: (e: SelectChangeEvent<string>) => void;
  options: string[];
  error?: boolean;
  helperText?: string;
}) => (
  <FormControl fullWidth sx={{ mb: 2 }} error={error}>
    <InputLabel>{label}</InputLabel>
    <Select label={label} value={value} onChange={onChange}>
      <MenuItem value="">
        <em>None</em>
      </MenuItem>
      {options.map((option, index) => (
        <MenuItem key={index} value={option}>
          {option}
        </MenuItem>
      ))}
    </Select>
    {helperText && <FormHelperText>{helperText}</FormHelperText>}
  </FormControl>
);

const PositionFields = ({
  position,
  onChange,
}: {
  position: PositionText;
  onChange: (e: React.ChangeEvent<HTMLInputElement>, field: PositionField) => void;
}) => (
  <Grid container spacing={2}>
    {POSITION_FIELDS.map((field) => (
      <Grid key={field} size={{ xs: 6, sm: 3 }}>
        <InputField
          label={field.charAt(0).toUpperCase() + field.slice(1)}
          value={position[field] ?? 0}
          onChange={(e) => onChange(e, field)}
        />
      </Grid>
    ))}
  </Grid>
);

interface AddVesselMenuProps {
  open: boolean;
  onClose: () => void;
  onAddVessel: (agent: Agent) => void;
  clickedLatLng: { lat: number; lng: number } | null;
  initialHeading?: number;
  initialAgent?: Agent;
  existingNames?: string[];
  onEnterWaypointPickMode?: (
    initialWaypoints: { lat: number; lng: number }[],
    loop: boolean,
    onDone: (wps: { lat: number; lng: number }[]) => void
  ) => void;
}

export const AddVesselMenu: React.FC<AddVesselMenuProps> = ({
  open,
  onClose,
  onAddVessel,
  clickedLatLng,
  initialHeading = 0,
  initialAgent,
  existingNames = [],
  onEnterWaypointPickMode,
}) => {
  const [formErrors, setFormErrors] = useState<{ model?: string; vesselName?: string }>({});
  const [modelList, setModelList] = useState<string[]>([]);
  const [sensorCatalog, setSensorCatalog] = useState<SensorTypeDef[]>([]);

  const initialPosition: GeoPoint = initialAgent?.position ?? {
    latitude: clickedLatLng ? roundToMaxDecimals(clickedLatLng.lat) : 0,
    longitude: clickedLatLng ? roundToMaxDecimals(clickedLatLng.lng) : 0,
    altitude: 0,
  };

  const initialHeadingValue = initialAgent?.heading ?? initialHeading;

  const [powerProviders, setPowerProviders] = useState<DraftPowerProvider[]>(() => entriesToPowerDraft(initialAgent?.powerProviders));
  const powerOn = hasActiveProvider(powerProviders);
  const powerError = getPowerError(powerProviders);

  const [draft, setDraft] = useState<AgentDraft>(() => ({
    name: initialAgent?.name ?? '',
    model: initialAgent?.model ?? '',
    position: initialPosition,
    heading: initialHeadingValue,
    physicsInterface: initialAgent?.physicsInterface,
    renderInterface: initialAgent?.renderInterface,
    waypointInterface: initialAgent?.waypointInterface,
    sensors: entriesToDraft(initialAgent?.sensors ?? [])
  }));

  const [positionText, setPositionText] = useState<PositionText>(() => ({
    latitude: String(initialPosition.latitude ?? 0),
    longitude: String(initialPosition.longitude ?? 0),
    altitude: String(initialPosition.altitude ?? 0),
    heading: String(roundToMaxDecimals(initialHeadingValue ?? 0)),
  }));

  useEffect(() => {
    listModels()
      .then(setModelList)
      .catch((err) => console.error('Error fetching models:', err));
  }, []);

  useEffect(() => {
    listSensorCatalog().then(setSensorCatalog);
  }, []);

  useEffect(() => {
    if (!draft.model) return;
    let cancelled = false;
    listModelSensors(draft.model).then((modelSensors) => {
      if (cancelled || !modelSensors) return;
      setDraft((prev) => {
        const added = prev.sensors.filter((s) => !s.fromModel);
        const wasOn = new Map(prev.sensors.filter((s) => s.fromModel).map((s) => [s.name, s.enabled !== false]));
        const fromModel: DraftSensor[] = modelSensors.map((m) => ({
          name: m.name, type: m.type, fromModel: true, enabled: wasOn.get(m.name) ?? true, details: m.details,
        }));
        return { ...prev, sensors: [...fromModel, ...added] };
      });
    });
    return () => { cancelled = true; };
  }, [draft.model]);

  useEffect(() => {
  if (!draft.model) return;
  let cancelled = false;
  listModelPower(draft.model).then((model) => {
    if (cancelled || !model) return;
    setPowerProviders((prev) => {
      const added = prev.filter((p) => !p.fromModel);
      const wasOn = new Map(prev.filter((p) => p.fromModel).map((p) => [p.name, p.enabled !== false]));
      const fromModel: DraftPowerProvider[] = model.map((m) => ({
        name: m.name, type: m.type, fromModel: true, enabled: wasOn.get(m.name) ?? true, details: m.details }));
      return [...fromModel, ...added];
    });
  });
  return () => { cancelled = true; };
}, [draft.model]);

  // check name not taken
  const takenNames = new Set(
    existingNames.filter((n) => n !== initialAgent?.name).map(normalizeName)
  );
  const nameTaken = draft.name.trim() !== '' && takenNames.has(normalizeName(draft.name));
  const nameError = formErrors.vesselName ?? (nameTaken ? NAME_TAKEN_MESSAGE : undefined);

  const physicsModes: PhysicsModes = {
    aerial: draft.physicsInterface?.domains.some((d) => d.domain === DomainType.Aerial) ?? false,
    surface: draft.physicsInterface?.domains.some((d) => d.domain === DomainType.Surface) ?? false,
    underwater: draft.physicsInterface?.domains.some((d) => d.domain === DomainType.Underwater) ?? false,
  };

  const physicsConfig: PhysicsConfig = {
    aerial: { interfaceType: '', uri: '', thrusters: [] },
    surface: { interfaceType: '', uri: '', thrusters: [] },
    underwater: { interfaceType: '', uri: '', thrusters: [] },
  };
  for (const dc of draft.physicsInterface?.domains ?? []) {
    const key = dc.domain.toLowerCase() as PhysicsMode;
    physicsConfig[key] = {
      interfaceType: dc.interfaceType,
      uri: dc.interfaceParams.uri,
      thrusters: dc.interfaceParams.thrusters,
    };
  }

  const initState = (() => {
    const d = draft.physicsInterface?.initDomain;
    return d ? d.charAt(0) + d.slice(1).toLowerCase() : '';
  })();

  const initStateOptions = (Object.entries(physicsModes) as [PhysicsMode, boolean][])
    .filter(([, enabled]) => enabled)
    .map(([mode]) => mode.charAt(0).toUpperCase() + mode.slice(1));

  // error when the chosen initial state doesn't match the vessel altitude
  const altitudeValue = toNumber(positionText.altitude);
  const expectedInitDomain = domainFromAltitude(altitudeValue);
  const initStateMismatch =
    !!draft.physicsInterface &&
    draft.physicsInterface.domains.length > 0 &&
    draft.physicsInterface.initDomain !== expectedInitDomain;
  const initStateError = initStateMismatch
    ? `Initial state doesn't match the altitude (${altitudeValue})`
    : undefined;

  const sensorsError = getSensorsError(draft.sensors);

  const toDomainType = (mode: PhysicsMode) =>
    DomainType[mode.charAt(0).toUpperCase() + mode.slice(1) as keyof typeof DomainType];

  const handleModelChange = (model: string) => {
    // default the vessel name to the model name, unless the user has typed their own name
    const nameIsAuto = draft.name.trim() === '' || draft.name === draft.model;
    setDraft((prev) => {
      const rendererIsAuto = 
        !!prev.renderInterface &&
        (prev.renderInterface.rendererType === '' || prev.renderInterface.rendererType === prev.model);
      return {
        ...prev,
        model,
        ...(nameIsAuto && { name: model }),
        ...(rendererIsAuto && { renderInterface: { ...prev.renderInterface!, rendererType: model } }),
      };
    });
    setFormErrors((prev) => ({
      ...prev,
      ...(model && { model: undefined }),
      ...(nameIsAuto && model && { vesselName: undefined }),
    }));
  };

  const handlePositionChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    field: PositionField
  ) => {
    const input = e.target.value;
    if (!NUMBER_INPUT_RE.test(input)) return;
    const decimals = input.split('.')[1]?.length ?? 0; // decimals are rounded to MAX DECIMALS
    const value = decimals > MAX_DECIMALS ? String(roundToMaxDecimals(parseFloat(input))) : input;
    setPositionText((prev) => ({ ...prev, [field]: value }));
  };

  const handlePhysicsToggle = (checked: boolean) => {
    setDraft((prev) => ({
      ...prev,
      physicsInterface: checked
        ? prev.physicsInterface ?? { initDomain: DomainType.Surface, domains: [] }
        : undefined,
      ...(checked && { waypointInterface: undefined }),
    }));
  };

  const handleWaypointToggle = (enabled: boolean) => {
    setDraft((prev) => ({
      ...prev,
      waypointInterface: enabled
        ? prev.waypointInterface ?? {
            enabled: true,
            loop: true,
            ...WAYPOINT_DEFAULTS,
            mode: '',
          }
        : undefined,
      ...(enabled && { physicsInterface: undefined }),
    }));
  };

  const handleModeChange = (mode: PhysicsMode, enabled: boolean) => {
    const altitude = toNumber(positionText.altitude);
    setDraft((prev) => {
      const domainType = toDomainType(mode);
      const existing = prev.physicsInterface?.domains ?? [];
      const domains = enabled
        ? existing.some((d) => d.domain === domainType)
          ? existing
          : [...existing, { domain: domainType, interfaceType: '', interfaceParams: { uri: '', thrusters: [] } }]
        : existing.filter((d) => d.domain !== domainType);
      const initDomain = pickInitDomain(
        domains.map((d) => d.domain),
        altitude,
        prev.physicsInterface?.initDomain
      );
      return { ...prev, physicsInterface: { initDomain, domains } };
    });
  };

  const handlePhysicsConfigChange = (
    mode: PhysicsMode,
    field: keyof PhysicsModeConfig,
    value: string | { name: string }[]
  ) => {
    setDraft((prev) => {
      const domainType = toDomainType(mode);
      const domains = [...(prev.physicsInterface?.domains ?? [])];
      const idx = domains.findIndex((d) => d.domain === domainType);
      if (idx < 0) return prev;
      const existing = domains[idx];
      if (field === 'interfaceType') {
        const interfaceType = value as string;
        const defaults = interfaceType === XDYN_WEBSOCKET ? XDYN_DEFAULTS[mode] : undefined;
        const params = existing.interfaceParams;
        domains[idx] = {
          ...existing,
          interfaceType,
          interfaceParams: defaults // only if not filled
            ? {
                ...params,
                uri: params.uri || defaults.uri,
                thrusters: params.thrusters.every((t) => !t.name.trim()) ? defaults.thrusters : params.thrusters,
              }
            : params,
        };
      } else {
        domains[idx] = { ...existing, interfaceParams: { ...existing.interfaceParams, [field]: value } };
      }
      return { ...prev, physicsInterface: { ...prev.physicsInterface!, domains } };
    });
  };

  const handleInitStateChange = (value: string) => {
    setDraft((prev) => {
      if (!prev.physicsInterface) return prev;
      const initDomain = value
        ? DomainType[value as keyof typeof DomainType]
        : prev.physicsInterface.initDomain;
      return { ...prev, physicsInterface: { ...prev.physicsInterface, initDomain } };
    });
  };

  const handleAddVessel = () => {
    const errors: { model?: string; vesselName?: string } = {};
    if (!draft.model) errors.model = 'Model is required';
    if (!draft.name.trim()) errors.vesselName = 'Vessel name is required';
    if (Object.keys(errors).length > 0) { setFormErrors(errors); return; }
    if (initStateError || sensorsError || powerError) return;
    const entries = draftToEntries(draft.sensors, powerOn);
    const powerEntries = draftToPowerEntries(powerProviders);
    onAddVessel(
      new Agent({
        ...draft,
        position: {
          ...draft.position,
          latitude: toNumber(positionText.latitude),
          longitude: toNumber(positionText.longitude),
          altitude: toNumber(positionText.altitude),
        },
        heading: toNumber(positionText.heading),
        sensors: entries.length ? entries : undefined,
        powerProviders: powerEntries.length ? powerEntries : undefined
      })
    );
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="xl"
      fullWidth
      keepMounted
      sx={{ '& .MuiDialog-paper': { height: 'calc(100% - 64px)' } }}>
      <DialogContent sx={{ overflowX: 'hidden', overflowY: 'auto' }}>
        <Grid container spacing={4}>
          {/* Column 1: Vessel Info */}
          <Grid size={{ xs: 12, md: 5 }}>
            <Typography variant="h6" fontWeight="bold" mb={1}>
              Vessel Info
            </Typography>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 6 }}>
                <SelectField
                  label="Model"
                  value={draft.model}
                  onChange={(e) => handleModelChange(e.target.value)}
                  options={modelList}
                  error={!!formErrors.model}
                  helperText={formErrors.model}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <InputField
                  label="Vessel Name"
                  value={draft.name}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, name: e.target.value }));
                    if (e.target.value.trim())
                      setFormErrors((prev) => ({ ...prev, vesselName: undefined }));
                  }}
                  error={!!nameError}
                  helperText={nameError}
                />
              </Grid>
            </Grid>
          </Grid>
          {/* Column 2: Position (wider) */}
          <Grid size={{ xs: 12, md: 7 }}>
            <Typography variant="h6" fontWeight="bold" mb={1}>
              Position
            </Typography>
            <PositionFields position={positionText} onChange={handlePositionChange} />
          </Grid>
        </Grid>

        <Typography variant="h6" fontWeight="bold" mt={1} mb={1}>
          Lotusim Plugin Params
        </Typography>
        <FormGroup row sx={{ flexWrap: 'nowrap', gap: 2, alignItems: 'flex-start' }}>
          <Box sx={{ flex: 1.5, minWidth: 0 }}>
            <VesselRenderingSection
              enabled={!!draft.renderInterface?.enabled}
              onToggle={(checked) =>
                setDraft((prev) => ({
                  ...prev,
                  renderInterface: checked
                    ? { enabled: true, rendererType: prev.renderInterface?.rendererType || prev.model, publishRender: prev.renderInterface?.publishRender ?? true }
                    : prev.renderInterface ? { ...prev.renderInterface, enabled: false } : undefined,
                }))
              }
              rendererType={draft.renderInterface?.rendererType ?? ''}
              onRendererTypeChange={(v) =>
                setDraft((prev) => ({ ...prev, renderInterface: { ...prev.renderInterface!, rendererType: v } }))
              }
              publishRender={draft.renderInterface?.publishRender ?? false}
              onPublishRenderChange={(v) =>
                setDraft((prev) => ({ ...prev, renderInterface: { ...prev.renderInterface!, publishRender: v } }))
              }
            />
          </Box>
          <Box sx={{ flex: 2, minWidth: 0 }}>
            <VesselPhysicsSection
              enabled={!!draft.physicsInterface}
              onToggle={handlePhysicsToggle}
              modes={physicsModes}
              onModeChange={handleModeChange}
              config={physicsConfig}
              onConfigChange={handlePhysicsConfigChange}
              initState={initState}
              onInitStateChange={handleInitStateChange}
              initStateOptions={initStateOptions}
              initStateError={initStateError}
            />
          </Box>
          <Box sx={{ flex: 2, minWidth: 0 }}>
            <VesselWaypointSection
              state={draft.waypointInterface}
              onChange={(patch) =>
                setDraft((prev) => ({ ...prev, waypointInterface: { ...prev.waypointInterface!, ...patch } }))
              }
              onToggle={handleWaypointToggle}
              onEnterPickMode={onEnterWaypointPickMode}
            />
          </Box>
        </FormGroup>

        <Typography variant="h6" fontWeight="bold" mt={1} mb={1}>
          Vessel Power Providers
        </Typography>
        <VesselPowerSection
          providers={powerProviders}
          onChange={setPowerProviders}
        />

        <Typography variant="h6" fontWeight="bold" mt={1} mb={1}>
          Vessel Sensors
        </Typography>
        <VesselSensorsSection
          sensors={draft.sensors}
          onChange={(sensors) => setDraft((prev) => ({ ...prev, sensors }))}
          catalog={sensorCatalog}
          powerEnabled={powerOn}
        />

        <Box display="flex" gap={2} mt={4}>
          <Button
            variant="contained"
            color="primary"
            onClick={handleAddVessel}
            disabled={nameTaken || !!initStateError || !!sensorsError}
            sx={{ flex: 1 }}
          >
            {initialAgent ? 'Save Changes' : 'Add Vessel'}
          </Button>
          <Button variant="outlined" color="secondary" onClick={onClose} sx={{ flex: 1 }}>
            Cancel
          </Button>
        </Box>
      </DialogContent>
    </Dialog>
  );
};
