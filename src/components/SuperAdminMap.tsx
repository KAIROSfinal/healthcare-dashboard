import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";
import { useEffect } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const redIcon = L.divIcon({
  className: "custom-emergency-pin",
  html: `<div style="background-color: #ef4444; width: 20px; height: 20px; border-radius: 50%; border: 2px solid #fff; box-shadow: 0 0 10px rgba(239,68,68,0.8);"></div>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

const ambulanceIcon = L.divIcon({
  className: "custom-ambulance-icon",
  html: `<div style="background-color: #1e293b; border: 2px solid #38bdf8; border-radius: 50%; width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; font-size: 16px;">🚑</div>`,
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

interface EmergencyItem {
  patientId: string;
  hospitalName: string;
  location: { lat: number; lng: number };
  routeCoordinates?: [number, number][];
}

interface SuperAdminMapProps {
  emergencies: EmergencyItem[];
  liveAmbulances: Record<string, { lat: number; lng: number; heading?: number }>;
}

function AutoFitBounds({ emergencies }: { emergencies: EmergencyItem[] }) {
  const map = useMap();
  useEffect(() => {
    if (emergencies.length === 0) return;
    const points: [number, number][] = emergencies.map((e) => [e.location.lat, e.location.lng]);
    const bounds = L.latLngBounds(points);
    map.fitBounds(bounds, { padding: [50, 50], maxZoom: 14 });
  }, [emergencies, map]);
  return null;
}

export default function SuperAdminMap({ emergencies, liveAmbulances }: SuperAdminMapProps) {
  return (
    <MapContainer center={[13.0827, 80.2707]} zoom={12} style={{ height: "500px", width: "100%" }}>
      <AutoFitBounds emergencies={emergencies} />
      <TileLayer url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" />

      {emergencies.map((e, idx) => {
        const liveLoc = liveAmbulances[e.patientId];
        const markerPos = liveLoc ? [liveLoc.lat, liveLoc.lng] : [e.location.lat, e.location.lng];

        return (
          <div key={`${e.patientId}-${idx}`}>
            <Marker position={[e.location.lat, e.location.lng]} icon={redIcon}>
              <Popup>
                <strong>🚨 Active Incident</strong><br />Patient: {e.patientId}<br />Assigned: {e.hospitalName}
              </Popup>
            </Marker>

            {e.routeCoordinates && (
              <Polyline positions={e.routeCoordinates} pathOptions={{ color: "#38bdf8", weight: 4, opacity: 0.7 }} />
            )}

            {liveLoc && (
              <Marker position={markerPos as [number, number]} icon={ambulanceIcon}>
                <Popup><strong>🚑 Live Telemetry Unit</strong><br />Patient: {e.patientId}</Popup>
              </Marker>
            )}
          </div>
        );
      })}
    </MapContainer>
  );
}