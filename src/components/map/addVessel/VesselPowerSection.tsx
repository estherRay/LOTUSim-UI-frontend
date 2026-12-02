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
  Chip,
  FormHelperText,
  IconButton,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import Grid from '@mui/material/Grid2';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import DeleteIcon from '@mui/icons-material/Delete';
import { DraftBattery, DraftGenerator, ModelPowerProvider } from '../../../types';

export type DraftPowerProvider =
  | DraftBattery
  | DraftGenerator
  | ModelPowerProvider;

interface VesselPowerSectionProps {
  providers: DraftPowerProvider[];
  onChange: (providers: DraftPowerProvider[]) => void;
}

const FUEL_TYPES = [
  { value: 'diesel', label: 'Diesel' },
  { value: 'gasoline', label: 'Gasoline' },
  { value: 'lng', label: 'Liquefied Natural Gas (LNG)' },
  { value: 'methanol', label: 'Methanol' },
];

const uniqueName = (base: string, providers: DraftPowerProvider[]) => {
  let candidate = base;
  let i = 2;

  while (
    providers.some(
      (p) => p.name.trim().toLowerCase() === candidate.toLowerCase()
    )
  ) {
    candidate = `${base}_${i++}`;
  }

  return candidate;
};

const createBattery = (
  existing: DraftPowerProvider[]
): DraftBattery => ({
  name: uniqueName('simple_battery', existing),
  type: 'simple_battery',
  capacityAh: 100,
  initialSoc: 0.95,
  voltageMin: 6.0,
  voltageNominal: 12.0,
});

const createGenerator = (
  type: 'simple_generator' | 'rpm_generator',
  existing: DraftPowerProvider[]
): DraftGenerator => ({
  name: uniqueName(type, existing),
  type,
  fuelType: 'diesel',
  fuelCapacity: 100,
  fuelLevelStart: 100,
  ratedOutputW: 1000,
  ...(type === 'rpm_generator' ? { ratedRpm: 2000 } : {}),
  efficiency: 0.5,
  voltageNominal: 48.0,
});

const NUMBER_RE = /^-?\d*\.?\d*(e[-+]?\d*)?$/i;

// Numeric field that preserves the user's text while editing.
const NumField = ({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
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

export const VesselPowerSection: React.FC<VesselPowerSectionProps> = ({
  providers,
  onChange,
}) => {
  const update = (
    index: number,
    patch: Partial<DraftBattery | DraftGenerator>
  ) => {
    onChange(
      providers.map((p, i) =>
        i === index && !p.fromModel ? { ...p, ...patch } : p
      ) as DraftPowerProvider[]
    );
  };

  const remove = (index: number) => {
    onChange(providers.filter((_, i) => i !== index));
  };

  const add = (type: string) => {
    if (type === 'simple_battery') {
      onChange([...providers, createBattery(providers)]);
    } else if (type === 'simple_generator' || type === 'rpm_generator') {
      onChange([...providers, createGenerator(type, providers)]);
    }
  };

  const renderModelProvider = (
    provider: ModelPowerProvider
  ) => (
    <Accordion
      key={`model-${provider.name}`}
      disableGutters
      sx={{ mb: 1 }}
    >
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            flexGrow: 1,
            minWidth: 0,
          }}
        >
          <Typography noWrap sx={{ flexGrow: 1 }}>
            {provider.name}
          </Typography>

          <Chip
            size="small"
            label={provider.type}
            variant="outlined"
          />

          <Chip
            size="small"
            label="from model"
          />
        </Box>
      </AccordionSummary>

      <AccordionDetails>
        {Object.keys(provider.details ?? {}).length > 0 ? (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'auto 1fr',
              columnGap: 2,
              rowGap: 0.5,
            }}
          >
            {Object.entries(provider.details ?? {}).map(
              ([key, value]) => (
                <React.Fragment key={key}>
                  <Typography variant="body2" color="text.secondary">
                    {key}
                  </Typography>

                  <Typography
                    variant="body2"
                    sx={{ wordBreak: 'break-word' }}
                  >
                    {value}
                  </Typography>
                </React.Fragment>
              )
            )}
          </Box>
        ) : (
          <Typography variant="body2" color="text.secondary">
            No model details available.
          </Typography>
        )}
      </AccordionDetails>
    </Accordion>
  );

  const renderAddedProvider = (
    provider: DraftBattery | DraftGenerator,
    index: number
  ) => (
    <Accordion
      key={`added-${provider.name}`}
      disableGutters
      sx={{ mb: 1 }}
    >
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            flexGrow: 1,
            minWidth: 0,
          }}
        >
          <Typography noWrap sx={{ flexGrow: 1 }}>
            {provider.name || '(unnamed)'}
          </Typography>

          <Chip
            size="small"
            label={provider.type}
            variant="outlined"
          />

          <IconButton
            component="span"
            size="small"
            color="error"
            title="Remove provider"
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
          {/* Name */}
          <Grid size={12}>
            <TextField
              label="Name"
              size="small"
              fullWidth
              value={provider.name}
              onChange={(e) =>
                update(index, { name: e.target.value })
              }
            />
          </Grid>

          {/* Battery parameters */}
          {provider.type === 'simple_battery' && (
            <>
              <Grid size={{ xs: 12, md: 6 }}>
                <NumField
                  label="Capacity (Ah)"
                  value={provider.capacityAh}
                  onChange={(v) => update(index, { capacityAh: v })}
                />
              </Grid>

              <Grid size={{ xs: 12, md: 6 }}>
                <NumField
                  label="Initial SOC (%)"
                  value={provider.initialSoc}
                  onChange={(v) => update(index, { initialSoc: v })}
                />
              </Grid>

              <Grid size={{ xs: 12, md: 6 }}>
                <NumField
                  label="Minimum voltage (V)"
                  value={provider.voltageMin}
                  onChange={(v) => update(index, { voltageMin: v })}
                />
              </Grid>

              <Grid size={{ xs: 12, md: 6 }}>
                <NumField
                  label="Nominal voltage (V)"
                  value={provider.voltageNominal}
                  onChange={(v) =>
                    update(index, { voltageNominal: v })
                  }
                />
              </Grid>
            </>
          )}

          {/* Generator parameters */}
          {(provider.type === 'simple_generator' ||
            provider.type === 'rpm_generator') && (
            <>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  select
                  label="Fuel type"
                  size="small"
                  fullWidth
                  value={provider.fuelType}
                  onChange={(e) =>
                    update(index, { fuelType: e.target.value })
                  }
                >
                  {FUEL_TYPES.map((fuel) => (
                    <MenuItem key={fuel.value} value={fuel.value}>
                      {fuel.label}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>

              <Grid size={{ xs: 12, md: 6 }}>
                <NumField
                  label="Fuel capacity"
                  value={provider.fuelCapacity}
                  onChange={(v) =>
                    update(index, { fuelCapacity: v })
                  }
                />
              </Grid>

              <Grid size={{ xs: 12, md: 6 }}>
                <NumField
                  label="Initial fuel level"
                  value={provider.fuelLevelStart}
                  onChange={(v) =>
                    update(index, { fuelLevelStart: v })
                  }
                />
              </Grid>

              <Grid size={{ xs: 12, md: 6 }}>
                <NumField
                  label="Rated output (W)"
                  value={provider.ratedOutputW}
                  onChange={(v) =>
                    update(index, { ratedOutputW: v })
                  }
                />
              </Grid>

              {/* RPM-specific parameter */}
              {provider.type === 'rpm_generator' && (
                <Grid size={{ xs: 12, md: 6 }}>
                  <NumField
                    label="Rated RPM (rpm)"
                    value={provider.ratedRpm ?? 0}
                    onChange={(v) =>
                      update(index, { ratedRpm: v })
                    }
                  />
                </Grid>
              )}

              <Grid size={{ xs: 12, md: 6 }}>
                <NumField
                  label="Efficiency"
                  value={provider.efficiency}
                  onChange={(v) =>
                    update(index, { efficiency: v })
                  }
                />
              </Grid>

              <Grid size={{ xs: 12, md: 6 }}>
                <NumField
                  label="Nominal voltage (V)"
                  value={provider.voltageNominal}
                  onChange={(v) =>
                    update(index, { voltageNominal: v })
                  }
                />
              </Grid>
            </>
          )}
        </Grid>
      </AccordionDetails>
    </Accordion>
  );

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
          label="Add a power provider"
          value=""
          onChange={(e) => add(e.target.value)}
        >
          <MenuItem value="simple_battery">Simple Battery</MenuItem>
          <MenuItem value="simple_generator">Simple Generator</MenuItem>
          <MenuItem value="rpm_generator">RPM Generator</MenuItem>
        </TextField>

        <FormHelperText>
          A vessel can have multiple batteries and generators.
        </FormHelperText>
      </Box>

      <Box sx={{ flex: 2, minWidth: 0 }}>
        {providers.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            No power providers.
          </Typography>
        ) : (
          providers.map((provider, index) =>
            provider.fromModel
              ? renderModelProvider(provider)
              : renderAddedProvider(provider, index)
          )
        )}
      </Box>
    </Box>
  );
};
