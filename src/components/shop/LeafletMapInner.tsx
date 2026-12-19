'use client';

import { useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { Crosshair } from 'lucide-react';
import 'leaflet/dist/leaflet.css';

export interface Point {
  lat: number;
  lng: number;
}

export interface MapFocus extends Point {
  zoom: number;
}

// Keep the marker usable even when an external icon CDN is blocked.
const pin = L.divIcon({
  className: '',
  html: '<svg width="30" height="42" viewBox="0 0 30 42" aria-hidden="true" style="pointer-events:none"><path fill="#800020" stroke="white" stroke-width="2" d="M15 40C13 36 1 24 1 15a14 14 0 0 1 28 0c0 9-12 21-14 25Z"/><circle cx="15" cy="15" r="5" fill="white"/></svg>',
  iconSize: [30, 42],
  iconAnchor: [15, 41],
});

// Only a search result or GPS fix moves the viewport. Dropping or dragging
// a marker must leave the chosen zoom and map position alone.
function MapControls({ focus, pick }: { focus: MapFocus; pick: (point: Point) => void }) {
  const map = useMap();
  useEffect(() => {
    map.setView([focus.lat, focus.lng], focus.zoom, { animate: false });
  }, [map, focus]);

  useMapEvents({
    click(event) { pick(event.latlng.wrap()); },
  });
  return null;
}

interface LeafletMapInnerProps {
  focus: MapFocus;
  position: Point | null;
  onChange: (point: Point) => void;
}

export default function LeafletMapInner({ focus, position, onChange }: LeafletMapInnerProps) {
  const map = useRef<L.Map | null>(null);
  return (
    <div className="relative isolate">
      <MapContainer
        ref={map}
        center={[focus.lat, focus.lng]}
        zoom={focus.zoom}
        doubleClickZoom={false}
        className="w-full h-64 z-0 rounded-lg border border-[var(--line)]"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
        <MapControls focus={focus} pick={onChange} />
        {position && (
          <Marker
            position={position}
            icon={pin}
            title="Delivery pin – drag to adjust"
            draggable
            eventHandlers={{
              dragend: (event) => onChange((event.target as L.Marker).getLatLng().wrap()),
            }}
          />
        )}
      </MapContainer>
      <Crosshair size={22} aria-hidden="true"
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none text-stone-800 drop-shadow-[0_0_2px_white]" />
      <button
        type="button"
        onClick={() => { if (map.current) onChange(map.current.getCenter().wrap()); }}
        className="absolute bottom-6 left-1/2 -translate-x-1/2 cursor-pointer rounded bg-white px-3 py-2 text-xs font-semibold whitespace-nowrap shadow-md border border-stone-200"
      >
        Place pin at map centre
      </button>
    </div>
  );
}
