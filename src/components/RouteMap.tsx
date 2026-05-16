import { useEffect, useState } from "react";
import { MapContainer, TileLayer, Polyline, Marker, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { X, Expand } from "lucide-react";

const ROUTE_COLOR = "#2563eb";        // blue-600
const ALT_COLOR = "#93c5fd";          // blue-300 (lyseblå)

const icon = L.divIcon({
  className: "",
  html: `<div style="width:20px;height:20px;border-radius:50%;background:${ROUTE_COLOR};border:3px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.4)"></div>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

const stopIcon = L.divIcon({
  className: "",
  html: `<div style="width:14px;height:14px;border-radius:50%;background:#fff;border:3px solid ${ROUTE_COLOR};box-shadow:0 1px 2px rgba(0,0,0,.3)"></div>`,
  iconSize: [14, 14],
  iconAnchor: [7, 7],
});

export type RouteAlt = {
  label: string;
  km: number;
  type: string;
  geometry: [number, number][];
};

type Pt = { lat: number; lng: number; label?: string };

function FitBounds({ geometry }: { geometry: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (geometry.length < 2) return;
    map.fitBounds(L.latLngBounds(geometry as any), { padding: [24, 24] });
  }, [geometry, map]);
  return null;
}

function MapBody({
  fra, til, stops, geometry, alternatives, selectedAlt, onSelectAlt, expanded,
}: {
  fra?: Pt | null;
  til?: Pt | null;
  stops?: Pt[];
  geometry: [number, number][];
  alternatives?: RouteAlt[];
  selectedAlt?: string | null;
  onSelectAlt?: (alt: RouteAlt) => void;
  expanded: boolean;
}) {
  const center = geometry[Math.floor(geometry.length / 2)];
  const selected = alternatives?.find((a) => a.type === selectedAlt);
  const others = alternatives?.filter((a) => a.type !== selectedAlt) ?? [];
  const active = selected?.geometry ?? geometry;

  return (
    <MapContainer center={center as any} zoom={7} style={{ height: "100%", width: "100%" }} scrollWheelZoom={expanded}>
      <TileLayer
        attribution='&copy; OpenStreetMap'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitBounds geometry={active} />

      {/* Alternative ruter (lyseblå, klikbare) */}
      {others.map((alt) => (
        <Polyline
          key={alt.type}
          positions={alt.geometry as any}
          pathOptions={{ color: ALT_COLOR, weight: 4, opacity: 0.85 }}
          eventHandlers={onSelectAlt ? { click: () => onSelectAlt(alt) } : undefined}
        />
      ))}

      {/* Valgt rute (blå) */}
      <Polyline
        positions={active as any}
        pathOptions={{ color: ROUTE_COLOR, weight: 5, opacity: 0.95 }}
      />

      {fra && <Marker position={[fra.lat, fra.lng] as any} icon={icon} />}
      {(stops ?? []).map((s, i) => (
        <Marker key={i} position={[s.lat, s.lng] as any} icon={stopIcon} />
      ))}
      {til && <Marker position={[til.lat, til.lng] as any} icon={icon} />}
    </MapContainer>
  );
}

export function RouteMap(props: {
  fra?: Pt | null;
  til?: Pt | null;
  stops?: Pt[];
  geometry?: [number, number][];
  alternatives?: RouteAlt[];
  selectedAlt?: string | null;
  onSelectAlt?: (alt: RouteAlt) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  if (!props.geometry || props.geometry.length < 2) return null;

  return (
    <>
      <div
        className="relative rounded-xl overflow-hidden border border-border cursor-pointer group"
        style={{ height: 220 }}
        onClick={() => setExpanded(true)}
      >
        {/* Thumbnail: clicks expand the map; alt-route selection happens in expanded view. */}
        <MapBody {...props} onSelectAlt={undefined} geometry={props.geometry} expanded={false} />
        <div className="absolute top-2 right-2 z-[1000] bg-background/90 backdrop-blur rounded-md p-1.5 shadow-md opacity-80 group-hover:opacity-100 transition pointer-events-none">
          <Expand size={14} />
        </div>
        {props.alternatives && props.alternatives.length > 1 && (
          <div className="absolute bottom-2 left-2 z-[1000] bg-background/90 backdrop-blur rounded-md px-2 py-1 text-[11px] text-muted-foreground shadow-md pointer-events-none">
            Tryk for at vælge alternativ rute
          </div>
        )}
      </div>

      {expanded && (
        <div
          className="fixed inset-0 z-[2000] bg-black/70 flex items-center justify-center p-4"
          onClick={() => setExpanded(false)}
        >
          <div
            className="relative w-full h-full max-w-5xl max-h-[90vh] rounded-2xl overflow-hidden bg-background shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setExpanded(false)}
              className="absolute top-3 right-3 z-[1000] bg-background rounded-full p-2 shadow-md hover:bg-secondary transition"
              aria-label="Luk kort"
            >
              <X size={18} />
            </button>
            {props.alternatives && props.alternatives.length > 1 && (
              <div className="absolute top-3 left-3 z-[1000] bg-background/95 backdrop-blur rounded-md px-3 py-1.5 text-xs font-medium shadow-md">
                Klik på en lyseblå rute for at vælge den
              </div>
            )}
            <MapBody {...props} geometry={props.geometry} expanded={true} />
          </div>
        </div>
      )}
    </>
  );
}
