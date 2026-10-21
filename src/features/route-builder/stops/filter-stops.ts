import type { Stop } from '../types';

export function filterStops(stops: Stop[], query: string): Stop[] {
  const text = query.trim().toLowerCase();
  if (!text) return stops;
  const digits = text.replace(/\D/g, '');
  const phoneQuery = /^[\d\s()+.\-]+$/.test(text) && digits.length >= 3;
  return stops.filter(stop => stop.name.toLowerCase().includes(text)
    || stop.address.toLowerCase().includes(text)
    || (phoneQuery && stop.phone.replace(/\D/g, '').includes(digits)));
}

export function groupStops(stops: Stop[]): { title: string; data: Stop[] }[] {
  const groups = new Map<string, Stop[]>();
  for (const stop of [...stops].sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }))) {
    const initial = stop.name.trim().charAt(0).toUpperCase();
    const title = /^[A-Z]$/.test(initial) ? initial : '#';
    const data = groups.get(title) ?? [];
    data.push(stop);
    groups.set(title, data);
  }
  return [...groups].sort(([a], [b]) => a === '#' ? -1 : b === '#' ? 1 : a.localeCompare(b, 'en'))
    .map(([title, data]) => ({ title, data }));
}
