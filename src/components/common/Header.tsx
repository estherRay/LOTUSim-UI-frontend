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
 * *******************************   HEADER COMPONENT   ********************************
 * ************************************************************************************
 *
 * A reusable top navigation header for the dashboard.
 *
 */

import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { AppBar, Box, Button, Toolbar, Typography } from '@mui/material';
import HelpButton from './HelpButton';

interface HeaderProps {
  backgroundPrimaryColor?: string;
  textPrimaryColor?: string;
  title: string;
}

/**
 * Header Component
 *
 * A top navigation header with a title and navigation buttons.
 *
 * @param backgroundPrimaryColor - Background color of the header bar.
 * @param textPrimaryColor - Color for the text and buttons.
 * @param title - Title text displayed in the header.
 *
 *  * @example
 * <Header
 *    title="Dashboard"
 *    backgroundPrimaryColor="#1a2027"
 *    textPrimaryColor="#FFFFFF"
 * />
 */
const Header: React.FC<HeaderProps> = ({
  backgroundPrimaryColor = '#282c34',
  textPrimaryColor = '#FFFFFF',
  title,
}) => {
  const navigate = useNavigate();
  const location = useLocation();

  const goTo = (path: string) => {
    if (location.pathname === path) {
      navigate(0);
    } else {
      navigate(path);
    }
  };

  const navItems = [
    { label: 'Home', onClick: () => goTo('/') },
    { label: 'Models', onClick: () => goTo('/models') },
    { label: 'Scenarios', onClick: () => goTo('/scenarios') },
  ];

  return (
    <AppBar
      position="sticky"
      sx={{
        backgroundColor: backgroundPrimaryColor,
        height: '64px',
      }}
    >
      <Toolbar
        className="App-header"
        sx={{
          justifyContent: 'space-between',
          minHeight: '64px',
          height: '100%',
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            height: '100%',
            gap: { xs: '4px', sm: '16px', md: '24px' },
          }}
        >
          <Button
            onClick={() => goTo('/')}
            sx={{ color: textPrimaryColor, gap: '8px' }}
          >
            <Box
              component="img"
              src="/lotus.svg"
              alt="Lotus logo"
              sx={{
                height: 'clamp(14px, calc(1.3vw + 1rem), 28px)',
                width: 'auto',
              }}
            />
            <Typography
              variant="h4"
              sx={{
                fontWeight: 700,
                fontSize: 'clamp(14px, calc(1.3vw + 1rem), 28px)',
                color: textPrimaryColor,
              }}
            >
              {title}
            </Typography>
          </Button>

          {navItems.map((item) => (
            <Button
              key={item.label}
              onClick={item.onClick}
              sx={{
                color: textPrimaryColor,
                fontWeight: 700,
                fontSize: 'clamp(8px, calc(0.8vw + 0.8rem), 18px)',
              }}
            >
              {item.label}
            </Button>
          ))}
        </Box>
        <HelpButton />
      </Toolbar>
    </AppBar>
  );
};

export default Header;
