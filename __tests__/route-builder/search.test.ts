import { sova } from '../fixtures/stops';
import { filterStops, groupStops } from '@/features/route-builder/stops/filter-stops';

it('search is case insensitive', () => {
  expect(filterStops([sova], 'sOvA')).toEqual([sova]);
});
it('searches street names and phone digits from three digits', () => {
  expect(filterStops([sova], 'KING st')).toEqual([sova]);
  expect(filterStops([sova], '020 7946')).toEqual([sova]);
  expect(filterStops([sova], '477')).toEqual([sova]);
  expect(filterStops([sova], '77')).toEqual([]);
  expect(filterStops([sova], 'King 777')).toEqual([]);
});
it('returns all stops for an empty query', () => {
  expect(filterStops([sova], '  ')).toEqual([sova]);
});
it('groups numeric names before A and sorts names without mutating input', () => {
  const names = ['Zen Nails', 'Amber Wine Bar', '24/7 Pharmacy', 'Almond Patisserie'];
  const stops = names.map((name, i) => ({ ...sova, id: String(i), name }));
  expect(groupStops(stops).map(({ title, data }) => ({ title, names: data.map(s => s.name) }))).toEqual([
    { title: '#', names: ['24/7 Pharmacy'] },
    { title: 'A', names: ['Almond Patisserie', 'Amber Wine Bar'] },
    { title: 'Z', names: ['Zen Nails'] },
  ]);
  expect(stops.map(s => s.name)).toEqual(names);
});
