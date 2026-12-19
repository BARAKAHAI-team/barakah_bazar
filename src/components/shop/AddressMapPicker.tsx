'use client';

import { useEffect, useId, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import dynamic from 'next/dynamic';
import { Loader2, MapPin, Navigation } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Field } from '@/components/ui/Field';
import { AddressSearch, type AreaSuggestion } from './AddressSearch';
import type { MapFocus, Point } from './LeafletMapInner';

const LeafletMapInner = dynamic(() => import('./LeafletMapInner'), {
  ssr: false,
  loading: () => <div className="grid h-64 place-items-center bg-[#FAF7F0] text-xs">Loading map…</div>,
});

export interface DeliveryAddress {
  line1: string;
  city: string;
  state: string;
  pincode: string;
  latitude: number | null;
  longitude: number | null;
}

export const emptyAddress: DeliveryAddress = {
  line1: '', city: '', state: '', pincode: '', latitude: null, longitude: null,
};

interface AddressMapPickerProps {
  value: DeliveryAddress;
  onChange: Dispatch<SetStateAction<DeliveryAddress>>;
  children?: ReactNode;
}

function pointOf(address: DeliveryAddress): Point | null {
  return address.latitude == null || address.longitude == null
    ? null : { lat: address.latitude, lng: address.longitude };
}

export function AddressMapPicker({ value, onChange, children }: AddressMapPickerProps) {
  const id = useId();
  const [focus, setFocus] = useState<MapFocus>(() => {
    const saved = pointOf(value);
    return saved ? { ...saved, zoom: 17 } : { lat: 9.9312, lng: 76.2673, zoom: 13 };
  });
  const [locating, setLocating] = useState(false);
  const [status, setStatus] = useState('');
  const current = useRef<AbortController | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const suggestedLine = useRef('');

  useEffect(() => () => {
    current.current?.abort();
    clearTimeout(timer.current);
  }, []);

  function startSelection() {
    current.current?.abort();
    clearTimeout(timer.current);
    current.current = new AbortController();
    setLocating(false);
    return current.current.signal;
  }

  function selectArea(area: AreaSuggestion) {
    startSelection();
    const { lat, lng, district, state, pincode } = area;
    setFocus({ lat, lng, zoom: 15 });
    const lastLine = suggestedLine.current;
    suggestedLine.current = area.area;
    onChange((prev) => ({
      latitude: lat, longitude: lng, city: district, state, pincode,
      line1: !prev.line1.trim() || prev.line1 === lastLine ? area.area : prev.line1,
    }));
    setStatus('Approximate area selected. Adjust the pin to your doorstep and check the address below.');
  }

  function dropPin(point: Point, recenter = false) {
    const signal = startSelection();
    const lat = Number(point.lat.toFixed(6));
    const lng = Number(point.lng.toFixed(6));
    if (recenter) setFocus({ lat, lng, zoom: 18 });
    const previousLine = suggestedLine.current;
    onChange((prev) => ({ ...prev, latitude: lat, longitude: lng }));
    setStatus('Pin selected. Looking up the address…');

    timer.current = setTimeout(async () => {
      try {
        const response = await fetch('/api/geo/reverse?lat=' + lat + '&lng=' + lng, { signal });
        if (!response.ok) throw new Error('Address lookup failed');
        const data = await response.json();
        if (signal.aborted) return;
        if (!data.ok || !data.address) throw new Error('Address missing');
        const address = data.address;
        // A customer can keep typing while the reverse lookup is running.
        const line = address.line1 || '';
        suggestedLine.current = line;
        onChange((prev) => ({
          ...prev,
          line1: (!prev.line1.trim() || prev.line1 === previousLine) && line ? line : prev.line1,
          city: prev.city === value.city ? address.city || prev.city : prev.city,
          state: prev.state === value.state ? address.state || prev.state : prev.state,
          pincode: prev.pincode === value.pincode ? address.pincode || prev.pincode : prev.pincode,
        }));
        setStatus('Pin selected. Check your house number, street and PIN code below.');
      } catch {
        if (!signal.aborted) setStatus('Pin selected. Address lookup unavailable. Check or enter the address below.');
      }
    }, 450);
  }

  function locate() {
    const signal = startSelection();
    if (!navigator.geolocation) {
      setStatus('Location unavailable. Search or select a pin on the map.');
      return;
    }
    setLocating(true);
    setStatus('');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (!signal.aborted) dropPin({ lat: coords.latitude, lng: coords.longitude }, true);
      },
      (error) => {
        if (signal.aborted) return;
        setLocating(false);
        setStatus((error.code === 1 ? 'Location permission denied.' : 'Location unavailable.') +
          ' Search or select a pin on the map.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }

  const position = pointOf(value);
  const update = (key: keyof Pick<DeliveryAddress, 'line1' | 'city' | 'state' | 'pincode'>, text: string) =>
    onChange((prev) => ({ ...prev, [key]: text }));

  return (
    <div className="space-y-3">
      <AddressSearch onSelect={selectArea} />
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="flex items-center gap-1 text-[var(--ink-muted)]">
          <MapPin size={14} className="text-[#B98725]" />
          {position ? position.lat.toFixed(6) + ', ' + position.lng.toFixed(6) : 'Select your delivery pin *'}
        </span>
        <Button type="button" variant="secondary" size="sm" disabled={locating}
          onClick={locate} className="gap-1.5 text-xs">
          {locating ? <Loader2 size={13} className="animate-spin" /> : <Navigation size={13} />}
          {locating ? 'Locating…' : 'Use My Current Location'}
        </Button>
      </div>
      <LeafletMapInner focus={focus} position={position} onChange={dropPin} />
      <p className="text-xs text-[var(--ink-muted)]">
        Tap the map or drag the pin. You can also move the map and place the pin at the crosshair.
      </p>
      <p role="status" className="text-xs font-medium text-[#0F3E2E]">{status}</p>
      <Field label="Address Line 1" htmlFor={id + '-line'} required>
        <Input id={id + '-line'} value={value.line1} autoComplete="address-line1"
          onChange={(event) => update('line1', event.target.value)}
          placeholder="Flat, house number, building, street" required />
      </Field>
      {children}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Field label="City / District" htmlFor={id + '-city'} required>
          <Input id={id + '-city'} value={value.city} autoComplete="address-level2"
            onChange={(event) => update('city', event.target.value)} required />
        </Field>
        <Field label="State" htmlFor={id + '-state'} required>
          <Input id={id + '-state'} value={value.state} autoComplete="address-level1"
            onChange={(event) => update('state', event.target.value)} required />
        </Field>
        <Field label="PIN code" htmlFor={id + '-pin'} required>
          <Input id={id + '-pin'} value={value.pincode} autoComplete="postal-code"
            inputMode="numeric" maxLength={6} pattern="[1-9][0-9]{5}"
            onChange={(event) => update('pincode', event.target.value.replace(/\D/g, ''))}
            placeholder="6 digits" required />
        </Field>
      </div>
    </div>
  );
}
