/*
 * Copyright (c) 2026 Naval Group
 *
 * This program and the accompanying materials are made available under the
 * terms of the Eclipse Public License 2.0 which is available at
 * https://www.eclipse.org/legal/epl-2.0.
 *
 * SPDX-License-Identifier: EPL-2.0
 */
import React, { useEffect, useState } from 'react';
import { TextField } from '@mui/material';

// numeric input that keeps the raw text while typing
const NUMBER_RE = /^-?\d*\.?\d*(e[-+]?\d*)?$/i;

export const NumField = ({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  disabled?: boolean;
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
      disabled={disabled}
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