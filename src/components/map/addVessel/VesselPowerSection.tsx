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
import UndoIcon from '@mui/icons-material/Undo';
import { NumField } from './NumField';
import { PowerParamDef, PowerTypeDef } from '../../../types';
import { DraftPowerProvider, createProvider, providerNameError} from './powerUtils';

interface VesselPowerSectionProps {
  providers: DraftPowerProvider[];
  onChange: (providers: DraftPowerProvider[]) => void;
  types: PowerTypeDef[];
}

export const VesselPowerSection: React.FC<VesselPowerSectionProps> = ({ providers, onChange, types }) => {
  const update = (index: number, patch: Partial<DraftPowerProvider>) =>
    onChange(providers.map((p, i) => (i === index ? { ...p, ...patch } : p)));

  const setParam = (index: number, key: string, value: number | string) =>
    update(index, { params: { ...providers[index].params, [key]: value } });

  const remove = (index: number) => onChange(providers.filter((_, i) => i !== index));

  const renderModelProvider = (p: DraftPowerProvider, index: number) => {
    const off = p.enabled === false;
    return (
      <Accordion key={`model-${p.name}`} disableGutters sx={{ mb: 1 }}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexGrow: 1, minWidth: 0 }}>
            <Typography
              noWrap
              sx={{ flexGrow: 1, textDecoration: off ? 'line-through' : undefined, color: off ? 'text.disabled' : undefined }}
            >
              {p.name}
            </Typography>
            <Chip size="small" label={off ? 'removed' : 'from model'} />
            <IconButton
              component="span"
              size="small"
              color={off ? 'default' : 'error'}
              title={off ? 'Keep this provider' : 'Remove it from this vessel'}
              onClick={(e) => {
                e.stopPropagation();
                update(index, { enabled: off ? true : false });
              }}
            >
              {off ? <UndoIcon fontSize="small" /> : <DeleteIcon fontSize="small" />}
            </IconButton>
          </Box>
        </AccordionSummary>
        <AccordionDetails>
          {Object.keys(p.details ?? {}).length > 0 ? (
            <Box sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto 1fr', columnGap: 2, rowGap: 0.5 }}>
              {Object.entries(p.details ?? {}).map(([key, value]) => (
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
          ) : (
            <Typography variant="body2" color="text.secondary">
              No model details available.
            </Typography>
          )}
        </AccordionDetails>
      </Accordion>
    );
  };

  const renderAddedProvider = (p: DraftPowerProvider, index: number) => {
    const defs: PowerParamDef[] = types.find((t) => t.type === p.type)?.params ?? [];
    const error = providerNameError(p, providers);
    return (
      <Accordion key={`added-${index}`} disableGutters sx={{ mb: 1 }}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexGrow: 1, minWidth: 0 }}>
            <Typography noWrap sx={{ flexGrow: 1 }}>
              {p.name || '(unnamed)'}
            </Typography>
            <Chip size="small" label={p.type} variant="outlined" />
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
            <Grid size={12}>
              <TextField
                label="Name"
                size="small"
                fullWidth
                value={p.name}
                error={!!error}
                helperText={error}
                onChange={(e) => update(index, { name: e.target.value })}
              />
            </Grid>
            {defs.map((def) => (
              <Grid key={def.key} size={{ xs: 12, md: 6 }}>
                {def.options ? (
                  <TextField
                    select
                    label={def.label}
                    size="small"
                    fullWidth
                    value={(p.params?.[def.key] as string) ?? def.default}
                    onChange={(e) => setParam(index, def.key, e.target.value)}
                  >
                    {def.options.map((o) => (
                      <MenuItem key={o.value} value={o.value}>
                        {o.label}
                      </MenuItem>
                    ))}
                  </TextField>
                ) : (
                  <NumField
                    label={def.unit ? `${def.label} (${def.unit})` : def.label}
                    value={(p.params?.[def.key] as number) ?? (def.default as number)}
                    onChange={(v : number) => setParam(index, def.key, v)}
                  />
                )}
              </Grid>
            ))}
          </Grid>
        </AccordionDetails>
      </Accordion>
    );
  };

  return (
    <Box sx={{ border: '1px solid #ccc', borderRadius: 2, p: 2, mb: 2, display: 'flex', gap: 2, alignItems: 'flex-start' }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <TextField
          select
          fullWidth
          label="Add a power provider"
          value=""
          onChange={(e) => {
            const def = types.find((t) => t.type === e.target.value);
            if (def) onChange([...providers, createProvider(def, providers)]);
          }}
        >
          {types.map((t) => (
            <MenuItem key={t.type} value={t.type}>
              {t.label}
            </MenuItem>
          ))}
        </TextField>
        <FormHelperText>
          A vessel can have several batteries and generators
        </FormHelperText>
      </Box>
      <Box sx={{ flex: 2, minWidth: 0 }}>
        {providers.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            No power providers
          </Typography>
        ) : (
          providers.map((p, i) => (p.fromModel ? renderModelProvider(p, i) : renderAddedProvider(p, i)))
        )}
      </Box>
    </Box>
  );
};
