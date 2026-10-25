import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet.heat";
import { useTheme } from "../../providers/ThemeProvider";

interface HeatPoint {
  lat: number;
  lng: number;
  intensity: number;
  triage: string;
}

interface FleetHeatmapProps {
  apiBaseUrl: string;
  liveAmbulances: Record<string, { lat: number; lng: number; heading?: number }>;
}

interface LeafletHeatLayer {
  addTo: (map: L.Map) => { removeLayer: (layer: unknown) => void };
}

interface LeafletHeatModule {
  heatLayer: (
    latlngs: Array<[number, number, number]>,
    options: {
      radius?: number;
      blur?: number;
      maxZoom?: number;
      gradient?: Record<number, string>;
    }
  ) => LeafletHeatLayer;
}

function HeatmapLayer({ points }: { points: HeatPoint[] }) {
  const map = useMap();

  useEffect(() => {
    if (!points || points.length === 0) return;

    const heatArray = points.map((p) => [p.lat, p.lng, p.intensity] as [number, number, number]);
    const leafletHeat = L as unknown as LeafletHeatModule;

    const heat = leafletHeat.heatLayer(heatArray, {
      radius: 28,
      blur: 20,
      maxZoom: 17,
      gradient: {
        0.2: "#38bdf8",
        0.5: "#eab308",
        0.8: "#f97316",
        1.0: "#ef4444",
      },
    }).addTo(map);

    return () => {
      map.removeLayer(heat as unknown as L.Layer);
    };
  }, [map, points]);

  return null;
}

const ambulanceIcon = L.divIcon({
  html: `<div style="font-size: 22px; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.5));">🚑</div>`,
  className: "custom-ambulance-pin",
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

export default function FleetHeatmap({ apiBaseUrl, liveAmbulances }: FleetHeatmapProps) {
  const { theme } = useTheme();
  const [heatPoints, setHeatPoints] = useState<HeatPoint[]>([]);
  const [showHeat, setShowHeat] = useState(true);
  const [showFleet, setShowFleet] = useState(true);

  const tileUrl =
    theme === "dark"
      ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
      : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

  const tileAttribution =
    theme === "dark"
      ? '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
      : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

  useEffect(() => {
    let isSubscribed = true;

    const fetchHeatmap = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const res = await fetch(`${apiBaseUrl}/api/v1/sos/analytics/demand-heatmap`, {
          headers: {
            Authorization: `Bearer ${session?.access_token || ''}`,
          },
        });
        if (res.ok && isSubscribed) {
          const data = (await res.json()) as HeatPoint[];
          setHeatPoints(data.filter((p) => !isNaN(p.lat) && !isNaN(p.lng)));
        }
      } catch (err) {
        console.error("Failed to load demand heatmap:", err);
      }
    };

    void fetchHeatmap();
    const interval = setInterval(() => {
      void fetchHeatmap();
    }, 15000);

    return () => {
      isSubscribed = false;
      clearInterval(interval);
    };
  }, [apiBaseUrl]);

  return (
    <div className="relative h-120 w-full overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-xl">
      <div className="absolute right-4 top-4 z-1000 flex gap-2 rounded-xl border border-slate-700 bg-slate-950/80 p-2 text-xs font-bold backdrop-blur-md">
        <button
          onClick={() => setShowHeat((prev) => !prev)}
          className={`rounded px-3 py-1.5 transition ${
            showHeat ? "bg-red-600 text-white shadow-sm" : "bg-slate-800 text-slate-400 hover:bg-slate-700"
          }`}
        >
          {showHeat ? "🔥 Heatmap: Active" : "Heatmap: Muted"}
        </button>
        <button
          onClick={() => setShowFleet((prev) => !prev)}
          className={`rounded px-3 py-1.5 transition ${
            showFleet ? "bg-sky-600 text-white shadow-sm" : "bg-slate-800 text-slate-400 hover:bg-slate-700"
          }`}
        >
          {showFleet ? "🚑 Fleet Units: Active" : "Fleet Units: Muted"}
        </button>
      </div>

      <MapContainer
        center={[13.0827, 80.2707]}
        zoom={12}
        style={{ height: "100%", width: "100%" }}
        zoomControl={false}
      >
        <TileLayer
          url={tileUrl}
          attribution={tileAttribution}
          className={theme === "dark" ? "dark-map-tiles" : ""}
        />

        {showHeat && <HeatmapLayer points={heatPoints} />}

        {showFleet &&
          Object.entries(liveAmbulances).map(([patientId, coords]) => (
            <Marker
              key={patientId}
              position={[coords.lat, coords.lng]}
              icon={ambulanceIcon}
            >
              <Popup>
                <div className="text-xs p-1">
                  <p className="font-bold text-slate-900 flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    Ambulance En Route
                  </p>
                  <p className="text-slate-600 font-mono mt-1 font-semibold">Incident: {patientId}</p>
                  {coords.heading !== undefined && (
                    <p className="text-slate-500 text-[10px] mt-0.5">Bearing: {coords.heading}°</p>
                  )}
                </div>
              </Popup>
            </Marker>
          ))}
      </MapContainer>
    </div>
  );
}
