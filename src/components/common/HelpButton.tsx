/*
 * Copyright (c) 2025 Naval Group
 *
 * This program and the accompanying materials are made available under the
 * terms of the Eclipse Public License 2.0 which is available at
 * https://www.eclipse.org/legal/epl-2.0.
 *
 * SPDX-License-Identifier: EPL-2.0
 */

import React, { useState } from 'react';
import CloseIcon from '@mui/icons-material/Close';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Tooltip,
  Typography,
} from '@mui/material';

import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import HomeIcon from '@mui/icons-material/Home';
import ViewInArIcon from '@mui/icons-material/ViewInAr';
import MapIcon from '@mui/icons-material/Map';
import BuildIcon from '@mui/icons-material/Build';

const HelpButton: React.FC = () => {
  const [open, setOpen] = useState(false);

  const handleClose = () => setOpen(false);

  return (
    <>
      <Tooltip title="Help and user guide">
        <IconButton
          onClick={() => setOpen(true)}
          aria-label="Open user guide"
          sx={{
            color: 'inherit',
            border: 'none',
            borderRadius: 2,
            filter: 'brightness(0) invert(1)',
            p: 1,
            '&:hover': {
              backgroundColor: 'rgba(255,255,255,0.12)',
            },
          }}
        >
          <HelpOutlineIcon />
        </IconButton>
      </Tooltip>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        maxWidth="md"
        fullWidth
        scroll="paper"
        slotProps={{
          paper: {
            sx: {
              backgroundColor: '#282c34',
              color: '#fff',
              backgroundImage: 'none',
            },
          },
        }}
      >
        <DialogTitle
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            color: '#fff',
          }}
          >
          Help and User Guide

          <IconButton
            onClick={() => setOpen(false)}
            aria-label="close"
            sx={{
              color: '#fff',
              '&:hover': {
                backgroundColor: 'rgba(255,255,255,0.12)',
              },
            }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>

        <DialogContent>
          <Box sx={{ mb: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
              <HomeIcon sx={{ color: '#90caf9' }} />
              <Typography variant="h6" fontWeight="bold">
                Home
              </Typography>
            </Box>

            <Typography variant="body2" component="p" sx={{ mb: 2 }}>
              The Home page is where you can launch and monitor your simulation scenarios.
            </Typography>

            <Typography variant="body2" component="p" sx={{ mb: 2 }}>
              Simply select a scenario from the available list and launch it.
              Before launching another scenario, you must first clear the currently running scenario.
            </Typography>

            <Typography variant="subtitle2" fontWeight="bold" sx={{ mb: 1 }}>
              Map and vessel visualisation
            </Typography>

            <Typography variant="body2" component="p" sx={{ mb: 2 }}>
              The map displays the vessels spawned from your simulation. 
              Each vessel is assigned a random colour to help distinguish it from the others.
            </Typography>

            <Typography variant="body2" sx={{ mb: 1 }}>
              The outline colour indicates the vessel's domain:
            </Typography>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, ml: 1 }}>
              {[
                { color: '#9c27b0', label: 'Underwater domain' },
                { color: '#2196f3', label: 'Surface domain' },
                { color: '#ffffff', label: 'Aerial domain' },
              ].map((item) => (
                <Box
                  key={item.label}
                  sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}
                >
                  <Box
                    sx={{
                      width: 18,
                      height: 18,
                      borderRadius: '50%',
                      backgroundColor: 'transparent',
                      border: `3px solid ${item.color}`,
                      flexShrink: 0,
                    }}
                  />
                  <Typography variant="body2">
                    {item.label}
                  </Typography>
                </Box>
              ))}
            </Box>
          </Box>

          <Divider sx={{ borderColor: 'rgba(255,255,255,0.2)' }} />

          <Box sx={{ mb: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
              <ViewInArIcon sx={{ color: '#90caf9' }} />
              <Typography variant="h6" fontWeight="bold">
                Models
              </Typography>
            </Box>

            <Typography variant="body2" component="p" sx={{ mb: 2 }}>
              The Models page displays the list of available models in LOTUSim.
            </Typography>

            <Typography variant="body2" component="p" sx={{ mb: 2 }}>
              You can add your own models using the model creation interface. You will need:
            </Typography>

            <Box component="ul" sx={{ mt: 0, pl: 3 }}>
              <Typography component="li" variant="body2">
                An STL file containing the 3D model.
              </Typography>
              <Typography component="li" variant="body2">
                An image file to represent the model in the interface.
              </Typography>
            </Box>
          </Box>

          <Divider sx={{ borderColor: 'rgba(255,255,255,0.2)' }} />

          <Box sx={{ mb: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
              <MapIcon sx={{ color: '#90caf9' }} />
              <Typography variant="h6" fontWeight="bold">
                Scenarios
              </Typography>
            </Box>

            <Typography variant="body2" component="p" sx={{ mb: 2 }}>
              The Scenarios page displays all available simulation scenarios.
            </Typography>

            <Typography variant="body2" component="p" sx={{ mb: 2 }}>
              From this page, you can:
            </Typography>

            <Box component="ul" sx={{ mt: 0, pl: 3 }}>
              <Typography component="li" variant="body2">
                <strong>Create:</strong> Use the + Create a scenario button to configure a new scenario.
              </Typography>
              <Typography component="li" variant="body2">
                <strong>Edit:</strong> Modify an existing scenario.
              </Typography>
              <Typography component="li" variant="body2">
                <strong>Delete:</strong> Remove a scenario you no longer need.
              </Typography>
            </Box>
          </Box>

          <Divider sx={{ borderColor: 'rgba(255,255,255,0.2)' }} />

          <Box sx={{ mb: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
              <BuildIcon sx={{ color: '#90caf9' }} />
              <Typography variant="h6" fontWeight="bold">
                Troubleshooting
              </Typography>
            </Box>

            <Typography variant="body2" component="p" sx={{ mb: 2 }}>
              If your scenario does not launch, check that the required components are running:
            </Typography>

            <Box component="ul" sx={{ mt: 0, pl: 3 }}>
              <Typography component="li" variant="body2">
                LOTUSim backend
              </Typography>
              <Typography component="li" variant="body2">
                LOTUSim core
              </Typography>
              <Typography component="li" variant="body2">
                3D renderer (if using 3D visualisation)
              </Typography>
              <Typography component="li" variant="body2">
                Physics engine, such as xdyn (if using physics simulation)
              </Typography>
            </Box>

            <Typography variant="body2" component="p" sx={{ mt: 2 }}>
              Make sure that all the components required by your selected scenario are
              running before launching it.
            </Typography>
          </Box>
        </DialogContent>

        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setOpen(false)} variant="contained" color="primary">
            Got it
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default HelpButton;
