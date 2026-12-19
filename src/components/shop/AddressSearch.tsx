'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';

export interface AreaSuggestion {
  area: string;
  district: string;
  state: string;
  pincode: string;
  lat: number;
  lng: number;
}

export function AddressSearch({ onSelect }: { onSelect: (area: AreaSuggestion) => void }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<AreaSuggestion[]>([]);
  const [active, setActive] = useState(-1);
  const [status, setStatus] = useState('');
  const showList = open && results.length > 0;

  useEffect(() => {
    const term = query.trim();
    if (!open || term.length < 3) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch('/api/geo/search?q=' + encodeURIComponent(term), {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error('Search failed');
        const { results: areas } = await response.json();
        if (controller.signal.aborted) return;
        setResults(areas);
        setStatus(areas.length ? '' : 'No match. Try a PIN code or place the pin on the map.');
      } catch {
        if (!controller.signal.aborted) setStatus('Search unavailable. You can still select a pin below.');
      }
    }, 280);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, open]);

  function select(area: AreaSuggestion) {
    setOpen(false);
    setQuery('');
    setResults([]);
    setStatus('');
    setActive(-1);
    input.current?.blur();
    onSelect(area);
  }

  function highlight(index: number) {
    setActive(index);
    document.getElementById(id + '-' + index)?.scrollIntoView({ block: 'nearest' });
  }

  return (
    <Field label="Find your delivery area" htmlFor={id}>
      <div className="relative">
        <Input
          ref={input}
          id={id}
          type="search"
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={showList ? id + '-list' : undefined}
          aria-activedescendant={showList && active >= 0 ? id + '-' + active : undefined}
          placeholder="Search by locality, city or PIN code"
          maxLength={80}
          value={query}
          onFocus={() => setOpen(true)}
          onBlur={() => { setOpen(false); setActive(-1); }}
          onChange={(event) => {
            const text = event.target.value;
            setQuery(text);
            setResults([]);
            setActive(-1);
            setOpen(true);
            setStatus(text.trim().length >= 3 ? 'Searching…' : '');
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              if (showList) select(results[Math.max(active, 0)]);
            } else if (event.key === 'Escape') {
              event.preventDefault();
              setOpen(false);
              setActive(-1);
            } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              setOpen(true);
              if (results.length) {
                const next = event.key === 'ArrowDown' ? active + 1 : active < 0 ? results.length - 1 : active - 1;
                highlight((next + results.length) % results.length);
              }
            }
          }}
        />
        {showList && (
          <ul id={id + '-list'} role="listbox" aria-label="Matching localities"
            className="absolute z-20 mt-1 w-full max-h-60 overflow-auto rounded border border-[var(--line)] bg-white shadow-lg">
            {results.map((area, index) => (
              <li key={area.pincode + area.area} role="option" id={id + '-' + index}
                aria-selected={index === active}
                className="cursor-pointer px-3 py-2 text-sm hover:bg-stone-50 aria-selected:bg-amber-50"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => select(area)}>
                <strong>{area.area}</strong> · {area.pincode}
                <span className="block text-xs text-[var(--ink-muted)]">{area.district}, {area.state}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {open && status && <p role="status" className="text-xs text-[var(--ink-muted)]">{status}</p>}
    </Field>
  );
}
