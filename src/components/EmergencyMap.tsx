import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  useMap,
} from "react-leaflet";
import { useEffect } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { AnimatedAmbulanceMarker } from "./AnimatedAmbulanceMarker";

// FIX: Inline SVG Pin (No external dependencies to timeout)
const redIcon = L.divIcon({
  className: "custom-emergency-pin",
  html: `
    <div style="background-color: #ef4444; width: 24px; height: 24px; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); border: 2px solid #ffffff; box-shadow: 0 2px 6px rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center;">
      <div style="width: 8px; height: 8px; background-color: #ffffff; border-radius: 50%; transform: rotate(45deg);"></div>
    </div>
  `,
  iconSize: [24, 24],
  iconAnchor: [12, 24],
  popupAnchor: [0, -24],
});

// NEW: Static Ambulance Icon for Live Tracking
const ambulanceIcon = L.divIcon({
  className: "custom-ambulance-icon",
  html: `
    <div style="background-color: #ffffff; border: 2px solid #ef4444; border-radius: 50%; width: 38px; height: 38px; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 10px rgba(0,0,0,0.35); font-size: 20px;">
      🚑
    </div>
  `,
  iconSize: [38, 38],
  iconAnchor: [19, 19],
  popupAnchor: [0, -20],
});

export interface Emergency {
  patientId: string;
  location: {
    lat: number;
    lng: number;
  };
  hospitalName: string;
  etaMinutes: number | null;
  routeCoordinates?: [number, number][];
}

interface EmergencyMapProps {
  emergencies: Emergency[];
  liveAmbulances?: Record<string, { lat: number; lng: number; heading?: number }>;
}

function AutoFitBounds({ emergencies }: { emergencies: Emergency[] }) {
  const map = useMap();

  useEffect(() => {
    const validEmergencies = emergencies.filter(
      (e) => Number.isFinite(e.location?.lat) && Number.isFinite(e.location?.lng)
    );

    if (validEmergencies.length === 0) return;

    const allPoints: [number, number][] = [];
    validEmergencies.forEach((e) => {
      allPoints.push([e.location.lat, e.location.lng]);
      if (e.routeCoordinates && e.routeCoordinates.length > 0) {
        allPoints.push(...e.routeCoordinates);
      }
    });

    if (allPoints.length > 0) {
      const bounds = L.latLngBounds(allPoints);
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
    }
  }, [emergencies, map]);

  return null;
}

const EmergencyMap = ({ emergencies, liveAmbulances }: EmergencyMapProps) => {
  const defaultPosition: [number, number] = [13.0827, 80.2707];

  const firstEmergency = emergencies.find(
    (emergency) =>
      Number.isFinite(emergency.location?.lat) &&
      Number.isFinite(emergency.location?.lng)
  );

  const center: [number, number] = firstEmergency
    ? [firstEmergency.location.lat, firstEmergency.location.lng]
    : defaultPosition;

  return (
    <MapContainer center={center} zoom={13} style={{ height: "500px", width: "100%" }}>
      <AutoFitBounds emergencies={emergencies} />
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {emergencies.map((emergency, index) => {
        if (
          !Number.isFinite(emergency.location?.lat) ||
          !Number.isFinite(emergency.location?.lng)
        ) {
          return null;
        }

        const hasRoute = emergency.routeCoordinates && emergency.routeCoordinates.length > 1;
        const liveLocation = liveAmbulances?.[emergency.patientId];

        return (
          <div key={`${emergency.patientId}-${index}`}>
            {/* Patient Pin */}
            <Marker position={[emergency.location.lat, emergency.location.lng]} icon={redIcon}>
              <Popup>
                <strong>🚨 Emergency</strong>
                <br />Patient: {emergency.patientId}
                <br />Target: {emergency.hospitalName}
              </Popup>
            </Marker>

            {/* Static Route Polylines */}
            {hasRoute && (
              <>
                <Polyline
                  positions={emergency.routeCoordinates!}
                  pathOptions={{ color: "#ef4444", weight: 7, opacity: 0.35, lineCap: "round" }}
                />
                <Polyline
                  positions={emergency.routeCoordinates!}
                  pathOptions={{ color: "#dc2626", weight: 3.5, dashArray: "6, 8", opacity: 0.9 }}
                />

                {/* Vehicle Marker: Real GPS overrides Simulator */}
                {liveLocation ? (
                  <Marker position={[liveLocation.lat, liveLocation.lng]} icon={ambulanceIcon}>
                    <Popup>
                      <strong>🚑 Live Paramedic GPS</strong>
                      <br />Facility: {emergency.hospitalName}
                    </Popup>
                  </Marker>
                ) : (
                  <AnimatedAmbulanceMarker
                    routeCoordinates={emergency.routeCoordinates!}
                    durationSeconds={(emergency.etaMinutes ?? 1) * 60}
                    hospitalName={emergency.hospitalName}
                  />
                )}
              </>
            )}
          </div>
        );
      })}
    </MapContainer>
  );
};

export default EmergencyMap;