/*
 * Copyright (c) 2025 Naval Group
 *
 * This program and the accompanying materials are made available under the
 * terms of the Eclipse Public License 2.0 which is available at
 * https://www.eclipse.org/legal/epl-2.0.
 *
 * SPDX-License-Identifier: EPL-2.0
 */
import React, { useEffect, useState } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Checkbox,
  Chip,
  FormControlLabel,
  FormHelperText,
  IconButton,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import Grid from '@mui/material/Grid2';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import DeleteIcon from '@mui/icons-material/Delete';
import UndoIcon from '@mui/icons-material/Undo';
import { SensorTypeDef, VesselSensor } from '../../../types';
import { DraftSensor, normalizeSensorName, sensorNameError } from './sensorUtils';

const POSE_FIELDS = [
  { label: 'X (m)' },
  { label: 'Y (m)' },
  { label: 'Z (m)' },
  { label: 'Roll (rad)' },
  { label: 'Pitch (rad)' },
  { label: 'Yaw (rad)' },
];
const DEFAULT_POSE = [0, 0, 0, 0, 0, 0];

const uniqueName = (base: string, sensors: DraftSensor[]) => {
  let candidate = base;
  let i = 2;
  while (sensors.some((s) => normalizeSensorName(s.name) === normalizeSensorName(candidate))) {
    candidate = `${base}_${i++}`;
  }
  return candidate;
};

const createSensor = (def: SensorTypeDef, existing: DraftSensor[]): DraftSensor => ({
  name: uniqueName(`${def.type}_sensor`, existing),
  type: def.type,
  updateRate: def.defaultUpdateRate,
  pose: [...DEFAULT_POSE],
  params: Object.fromEntries(def.params.map((p) => [p.key, p.default])),
});

const NUMBER_RE = /^-?\d*\.?\d*(e[-+]?\d*)?$/i;

const NumField = ({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) => {
  const [text, setText] = useState(String(value));

  useEffect(() => {
    if (parseFloat(text) !== value) setText(String(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <TextField
      label={label}
      size="small"
      fullWidth
      value={text}
      onChange={(e) => {
        const input = e.target.value;
        if (!NUMBER_RE.test(input)) return;
        setText(input);
        const n = parseFloat(input);
        if (!isNaN(n)) onChange(n);
      }}
    />
  );
};

interface VesselSensorsSectionProps {
  sensors: DraftSensor[];
  onChange: (sensors: DraftSensor[]) => void;
  catalog: SensorTypeDef[];
}

export const VesselSensorsSection: React.FC<VesselSensorsSectionProps> = ({
  sensors,
  onChange,
  catalog,
}) => {
  const update = (index: number, patch: Partial<DraftSensor>) =>
    onChange(sensors.map((s, i) => (i === index ? { ...s, ...patch } : s)));

  const remove = (index: number) => onChange(sensors.filter((_, i) => i !== index));

  const add = (type: string) => {
    const def = catalog.find((c) => c.type === type);
    if (def) onChange([...sensors, createSensor(def, sensors)]);
  };

  const renderModelSensor = (sensor: DraftSensor, index: number) => {
    const disabled = sensor.alwaysOn === false;
    const details = Object.entries(sensor.details ?? {});
    return (
      <Accordion
        key={`model-${sensor.name}`}
        disableGutters
        sx={{ mb: 1, opacity: disabled ? 0.6 : 1 }}
      >
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexGrow: 1, minWidth: 0 }}>
            <Typography noWrap sx={{ flexGrow: 1 }}>
              {sensor.name}
            </Typography>
            <Chip size="small" label={disabled ? 'turned off' : 'from model'} />
            <IconButton
              component="span"
              size="small"
              title={disabled ? 'Turn this sensor back on' : 'Turn this sensor off for this vessel'}
              onClick={(e) => {
                e.stopPropagation();
                update(index, { alwaysOn: disabled });
              }}
            >
              {disabled ? <UndoIcon fontSize="small" /> : <DeleteIcon fontSize="small" />}
            </IconButton>
          </Box>
        </AccordionSummary>
        <AccordionDetails>
          {details.length > 0 && (
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: 'auto 1fr',
                columnGap: 2,
                rowGap: 0.5,
                mb: 0,
              }}
            >
              {details.map(([key, value]) => (
                <React.Fragment key={key}>
                  <Typography variant="body2" color="text.secondary">
                    {key}
                  </Typography>
                  <Typography variant="body2" sx={{ wordBreak: 'break-word' }}>
                    {value}
                  </Typography>
                </React.Fragment>
              ))}
            </Box>
          )}
        </AccordionDetails>
      </Accordion>
    );
  };

  const renderAddedSensor = (sensor: DraftSensor, index: number) => {
    const def = catalog.find((c) => c.type === sensor.type);
    const pose = sensor.pose ?? DEFAULT_POSE;
    const setPose = (i: number, v: number) =>
      update(index, { pose: pose.map((p, j) => (j === i ? v : p)) });
    const setParam = (key: string, v: number) =>
      update(index, { params: { ...sensor.params, [key]: v } });
    const setNoise = (group: string, field: 'mean' | 'stddev', v: number) =>
      update(index, {
        noise: { ...sensor.noise, [group]: { ...sensor.noise?.[group], [field]: v } } as VesselSensor['noise'],
      });
    const error = sensorNameError(sensor, sensors);

    return (
      <Accordion key={`added-${index}`} disableGutters sx={{ mb: 1 }}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexGrow: 1, minWidth: 0 }}>
            <Typography noWrap sx={{ flexGrow: 1 }}>
              {sensor.name || '(unnamed)'}
            </Typography>
            <IconButton
              component="span"
              size="small"
              color="error"
              title="Remove this sensor"
              onClick={(e) => {
                e.stopPropagation();
                remove(index);
              }}
            >
              <DeleteIcon fontSize="small" />
            </IconButton>
          </Box>
        </AccordionSummary>
        <AccordionDetails>
          <Grid container spacing={2}>
            <Grid size={12}>
              <TextField
                label="Name"
                size="small"
                fullWidth
                value={sensor.name}
                onChange={(e) => update(index, { name: e.target.value })}
                error={!!error}
                helperText={error}
              />
            </Grid>
            <Grid size={12}>
              <NumField
                label="Update rate (Hz)"
                value={sensor.updateRate ?? def?.defaultUpdateRate ?? 1}
                onChange={(v) => update(index, { updateRate: v })}
              />
            </Grid>

            <Grid size={12}>
              <Typography variant="subtitle2">Pose</Typography>
            </Grid>
            {POSE_FIELDS.map((f, i) => (
              <Grid key={f.label} size={{ xs: 6, md: 4 }}>
                <NumField label={f.label} value={pose[i] ?? 0} onChange={(v) => setPose(i, v)} />
              </Grid>
            ))}

            {(def?.params.length ?? 0) > 0 && (
              <Grid size={12}>
                <Typography variant="subtitle2">Parameters</Typography>
              </Grid>
            )}
            {def?.params.map((p) => (
              <Grid key={p.key} size={{ xs: 12, md: 6 }}>
                <NumField
                  label={p.unit ? `${p.label} (${p.unit})` : p.label}
                  value={sensor.params?.[p.key] ?? p.default}
                  onChange={(v) => setParam(p.key, v)}
                />
              </Grid>
            ))}

            {def?.noise && (
              <>
                <Grid size={12}>
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={!!sensor.noise}
                        onChange={(e) =>
                          update(index, {
                            noise: e.target.checked
                              ? Object.fromEntries(
                                  def.noise!.map((g) => [g.key, { mean: g.mean, stddev: g.stddev }])
                                )
                              : undefined,
                          })
                        }
                      />
                    }
                    label="Gaussian noise"
                  />
                </Grid>
                {sensor.noise &&
                  def.noise.map((g) => (
                    <React.Fragment key={g.key}>
                      <Grid size={12}>
                        <Typography variant="caption">{g.label}</Typography>
                      </Grid>
                      <Grid size={6}>
                        <NumField
                          label="Mean"
                          value={sensor.noise?.[g.key]?.mean ?? g.mean}
                          onChange={(v) => setNoise(g.key, 'mean', v)}
                        />
                      </Grid>
                      <Grid size={6}>
                        <NumField
                          label="Std deviation"
                          value={sensor.noise?.[g.key]?.stddev ?? g.stddev}
                          onChange={(v) => setNoise(g.key, 'stddev', v)}
                        />
                      </Grid>
                    </React.Fragment>
                  ))}
              </>
            )}
          </Grid>
        </AccordionDetails>
      </Accordion>
    );
  };

  return (
    <Box
      sx={{
        border: '1px solid #ccc',
        borderRadius: 2,
        p: 2,
        mb: 2,
        display: 'flex',
        gap: 2,
        alignItems: 'flex-start',
      }}
    >
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <TextField
          select
          fullWidth
          label="Add a sensor"
          value=""
          onChange={(e) => add(e.target.value)}
        >
          {catalog.map((def) => (
            <MenuItem key={def.type} value={def.type}>
              {def.label}
            </MenuItem>
          ))}
        </TextField>
        <FormHelperText>
          A vessel can have several sensors of the same type, with different names and poses.
        </FormHelperText>
      </Box>

      <Box sx={{ flex: 2, minWidth: 0 }}>
        {sensors.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            No sensors.
          </Typography>
        ) : (
          sensors.map((s, i) => (s.fromModel ? renderModelSensor(s, i) : renderAddedSensor(s, i)))
        )}
      </Box>
    </Box>
  );
};