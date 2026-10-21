export const rawStops24 = [
  ["Bluebell Event Hall", "42 Harbor St, Westfield", "020 7946 0220"],
  ["North Cafe", "12 North Rd, Northbridge", "+44-20-7946-0188"],
  ["Sova Studio Gallery", "42 King St, Northbridge", "02079460477"],
  ["Daily Farm Deli", "71 Queen St, Northbridge", "020-7946-0909"],
  ["Green Bay Hostel", "120 Bay St, Northbridge", "+44 20 7946 0633"],
  ["Rosewood Interiors", "94 Mill Lane, Northbridge", "020-7946-0101"],
  ["Zita Deli", "190 High St, Northbridge", "020-7946-0778"],
  ["Isaac's Hardware", "3 Market St, Northbridge", "07700900123"],
  ["Tal Optic", "189 High St, Northbridge", "020-7946-0202"],
  ["Eurocar Garage", "22 Forge Rd, Northbridge", "020-7946-0556"],
  ["Quicksilver Couriers", "28 Station Rd, Northbridge", "020-7946-0414"],
  ["Fleur Boutique", "60 Park Ave, Northbridge", "020-7946-0899"],
  ["Oren Dental Clinic", "14 Church St, Northbridge", "020-7946-0303"],
  ["Net Sport", "33 George St, Northbridge", "020-7946-0141"],
  ["Pilates 9 Studio", "31 Shore Rd, Northbridge", "020-7946-0232"],
  ["Eden Organic Market", "44 Garden Rd, Northbridge", "020-7946-0999"],
  ["Roma Pizza — Central Bus Station branch, 6th floor, next to the north elevator", "108 Market St, Northbridge", "020-7946-0100"],
  ["Checkpoint Logistics", "5 Dock Rd, Northbridge", "020-7946-0444"],
  ["Almond Patisserie", "77 Bridge St, Northbridge", "020-7946-0171"],
  ["24/7 Pharmacy", "12 Trade St, Eastvale", "020-7946-0808"],
  ["Ambassador Cars", "34 Ring Rd, Northbridge", "020-7946-0737"],
  ["Taylor & Sons Distribution", "18 Fiber Rd, Southgate", "020-7946-0606"],
  ["Amber Wine Bar", "24 Canal St, Northbridge", "020-7946-0282"],
  ["Zen Nails ✨", "30 Queen St, Northbridge", "020-7946-0515"]
].map(([name, address, phone], i) => ({
  id: `stp_${1000 + i}`,
  name,
  address,
  phone,
  zone: ['center', 'south', 'north', 'east'][i % 4],
  packages_max: i % 5 === 0 ? null : i % 3 === 0 ? String(4 + (i % 7)) : 4 + (i % 7),
  last_delivery_at: '2026-10-21T00:00:00.000Z',
}));

export const rawStop = { ...rawStops24[2], packages_max: 6 };
export const stop = {
  id: 'stp_1002',
  name: 'Sova Studio Gallery',
  address: '42 King St, Northbridge',
  phone: '02079460477',
  packagesMax: 6,
};
export const sova = stop;
