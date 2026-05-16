import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, MapPin, ChevronDown, Home, Briefcase, Clock } from "lucide-react";

export type AddressCandidate = {
  label: string;
  name?: string;
  locality?: string;
  lat: number;
  lng: number;
};

export type AddressPreset = {
  kind: "home" | "work" | "recent";
  label: string;
  value: string;
};

export function AddressAutocomplete({
  value,
  onChange,
  placeholder,
  className,
  autoSearchOnMount = false,
  autoSelectFirst = false,
  initialQuery,
  presets,
}: {
  value: string;
  onChange: (val: string, candidate?: AddressCandidate) => void;
  placeholder?: string;
  className?: string;
  autoSearchOnMount?: boolean;
  autoSelectFirst?: boolean;
  initialQuery?: string;
  presets?: AddressPreset[];
}) {
  const [suggestions, setSuggestions] = useState<AddressCandidate[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<number | null>(null);
  const lastQueryRef = useRef<string>("");
  const didAutoSearch = useRef(false);

  const fetchSuggestions = async (q: string, pickFirst = false) => {
    if (!q || q.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("geocode-suggest", {
        body: { query: q },
      });
      if (error) throw error;
      const cands: AddressCandidate[] = data?.candidates ?? [];
      setSuggestions(cands);
      lastQueryRef.current = q;
      if (pickFirst && cands[0]) onChange(cands[0].label, cands[0]);
    } catch (e) {
      console.warn("suggest failed", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const q = (initialQuery ?? value)?.trim();
    if (autoSearchOnMount && q && !didAutoSearch.current) {
      didAutoSearch.current = true;
      fetchSuggestions(q, autoSelectFirst);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onInput = (v: string) => {
    onChange(v);
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      fetchSuggestions(v);
      setOpen(true);
    }, 300);
  };

  const pick = (c: AddressCandidate) => {
    onChange(c.label, c);
    setOpen(false);
  };

  const pickPreset = (p: AddressPreset) => {
    onChange(p.value);
    setOpen(false);
    // try to geocode it so coords get attached
    fetchSuggestions(p.value, true);
  };

  const showPresets = open && presets && presets.length > 0 && (!value || value.trim().length < 2);
  const hasSuggestions = open && suggestions.length > 0;

  return (
    <div className="relative w-full min-w-0">
      <Input
        value={value}
        onChange={(e) => onInput(e.target.value)}
        onFocus={() => setOpen(true)}
        onBlur={() => { setTimeout(() => setOpen(false), 150); }}
        placeholder={placeholder}
        className={`${className ?? ""} pr-9`}
      />
      <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1 pointer-events-none">
        {loading
          ? <Loader2 size={16} className="animate-spin text-muted-foreground" />
          : <ChevronDown size={16} className={`text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />}
      </div>

      {(showPresets || hasSuggestions) && (
        <div className="absolute z-50 left-0 right-0 mt-1 bg-popover border border-border rounded-xl shadow-soft overflow-hidden">
          <ul className="max-h-72 overflow-y-auto">
            {showPresets && (
              <>
                <li className="px-4 pt-2 pb-1 text-[10px] uppercase tracking-wider text-muted-foreground">Hurtige valg</li>
                {presets!.map((p, i) => {
                  const Icon = p.kind === "home" ? Home : p.kind === "work" ? Briefcase : Clock;
                  return (
                    <li key={`p-${i}`}>
                      <button
                        type="button"
                        onMouseDown={(e) => { e.preventDefault(); pickPreset(p); }}
                        className="w-full text-left px-4 py-2.5 hover:bg-secondary flex items-start gap-2 text-sm"
                      >
                        <Icon size={14} className="mt-0.5 shrink-0 text-muted-foreground" />
                        <span className="flex-1 min-w-0">
                          <span className="block font-medium">{p.label}</span>
                          <span className="block text-xs text-muted-foreground truncate">{p.value}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </>
            )}
            {hasSuggestions && (
              <>
                {showPresets && <li className="border-t border-border my-1" />}
                {suggestions.map((c, i) => (
                  <li key={`s-${i}`}>
                    <button
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); pick(c); }}
                      className="w-full text-left px-4 py-3 hover:bg-secondary flex items-start gap-2 text-sm"
                    >
                      <MapPin size={14} className="mt-0.5 shrink-0 text-muted-foreground" />
                      <span>{c.label}</span>
                    </button>
                  </li>
                ))}
              </>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
