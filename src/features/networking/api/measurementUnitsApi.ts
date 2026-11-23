import { apiRequest, b2bPath } from '@/core/api';
import type { B2BPage, MeasurementUnit } from '../model/contracts';
const admin = '/api/admin/measurement-units' as const;
export const measurementUnitsApi = {
  list: (
    query: { search?: string; page: number; pageSize: number; active?: string },
    signal?: AbortSignal,
    management = false,
  ) =>
    apiRequest<B2BPage<MeasurementUnit>>(b2bPath(management ? admin : '/api/measurement-units'), {
      authenticated: true,
      signal,
      query: { ...query, active: query.active || undefined },
    }),
  save: (
    id: string | undefined,
    input: {
      name: string;
      isActive: boolean;
      expectedVersion?: number;
      baseUnitId?: string | null;
      factorToBase?: number | null;
    },
    signal?: AbortSignal,
  ) =>
    apiRequest<MeasurementUnit>(b2bPath(id ? `${admin}/${encodeURIComponent(id)}` : admin), {
      authenticated: true,
      signal,
      method: id ? 'PUT' : 'POST',
      body: input,
      replayOnUnauthorized: false,
    }),
  remove: (unit: MeasurementUnit, signal?: AbortSignal) =>
    apiRequest<undefined>(b2bPath(`${admin}/${encodeURIComponent(unit.measurementUnitId)}`), {
      authenticated: true,
      signal,
      method: 'DELETE',
      query: { expectedVersion: unit.version },
      replayOnUnauthorized: false,
    }),
};
