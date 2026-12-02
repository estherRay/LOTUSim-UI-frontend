/*
 * Copyright (c) 2025 Naval Group
 *
 * This program and the accompanying materials are made available under the
 * terms of the Eclipse Public License 2.0 which is available at
 * https://www.eclipse.org/legal/epl-2.0.
 *
 * SPDX-License-Identifier: EPL-2.0
 */
import { VesselPowerProvider } from '../../../types';

/** A battery/ generator in the dialog. `fromModel` power sources already exist in the model's SDF. */
export type DraftPowerSource = VesselPowerProvider & {
  fromModel?: boolean;
  // read-only values found in the model's SDF (only for `fromModel` sensors).
  details?: Record<string, string>;
};