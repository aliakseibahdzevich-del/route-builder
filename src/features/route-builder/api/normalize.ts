import { ApiError, type Stop } from '../types';

export function normalizeStops(payload: unknown): Stop[] {
  if (!isRecord(payload) || (payload.items !== null && !Array.isArray(payload.items))) {
    throw new ApiError('invalid-response', 'Invalid stops response');
  }

  const stops: Stop[] = [];
  const ids = new Set<string>();
  for (const item of payload.items ?? []) {
    if (!isRecord(item) || !isRequiredString(item.id) || !isRequiredString(item.name)
      || !isRequiredString(item.address) || !isRequiredString(item.phone)) {
      throw new ApiError('invalid-response', 'Invalid stop');
    }
    if (ids.has(item.id)) continue;
    ids.add(item.id);
    const limit = typeof item.packages_max === 'number' || typeof item.packages_max === 'string'
      ? Number(item.packages_max) : NaN;
    stops.push({
      id: item.id,
      name: item.name,
      address: item.address,
      phone: item.phone,
      packagesMax: Number.isSafeInteger(limit) && limit > 0 ? limit : null,
    });
  }
  return stops;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function isRequiredString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}
