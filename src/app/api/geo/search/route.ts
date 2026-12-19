import { NextRequest, NextResponse } from 'next/server';
import type { PostOffice } from 'india-pincode';

// The package reads data relative to __dirname, which only exists in its CommonJS build.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { loadData }: typeof import('india-pincode') = require('india-pincode');

function titleCase(text: string) {
  return text.toLowerCase().replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

// Keep the postcode directory on the server. Only the selected area needs to
// reach the map, and typing never sends customer addresses to a geocoder.
export function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get('q')?.trim().toLowerCase() ?? '';
  if (query.length < 3 || query.length > 80) return NextResponse.json({ results: [] });

  const terms = query.split(/[\s,]+/).filter(Boolean);
  if (!terms.length) return NextResponse.json({ results: [] });
  const numeric = /^\d+$/.test(query);
  const ranked: PostOffice[][] = [[], [], [], []];
  const seen = new Set<string>();
  for (const office of loadData()) {
    const { pincode, latitude, longitude } = office;
    if (latitude == null || longitude == null || latitude < 6 || latitude > 38 ||
        longitude < 68 || longitude > 98) continue;
    if (numeric && !pincode.startsWith(query)) continue;
    const area = office.area.toLowerCase();
    const district = office.district.toLowerCase();
    if (!numeric && !terms.every((term) =>
      area.includes(term) || district.includes(term) || pincode.startsWith(term) ||
      office.state.toLowerCase().includes(term)
    )) continue;

    const rank = area === query ? 0 : area.startsWith(terms[0]) ? 1 :
      office.officeType === 'HO' || office.officeType === 'GPO' ? 2 : 3;
    const key = pincode + area;
    if (ranked[rank].length === 8 || seen.has(key)) continue;
    ranked[rank].push(office);
    seen.add(key);
    if (ranked[0].length === 8) break;
  }
  const results = ranked.flat().slice(0, 8).map((office) => ({
    area: office.area.replace(/\s+[BSH]\.O\s*\(/i, ' ('),
    district: titleCase(office.district),
    state: titleCase(office.state),
    pincode: office.pincode,
    lat: Number(office.latitude!.toFixed(6)),
    lng: Number(office.longitude!.toFixed(6)),
  }));
  return NextResponse.json({ results });
}
