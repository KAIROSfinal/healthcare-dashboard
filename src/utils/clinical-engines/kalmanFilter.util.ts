/**
 * 2D Kinematic Kalman Filter for Vehicle Trajectory Smoothing
 * State Vector: [x, y, vx, vy]^T (latitude, longitude, velocity_lat, velocity_lng)
 */
export interface KalmanState {
  lat: number;
  lng: number;
  vLat: number;
  vLng: number;
  variance: number; // Error covariance P
  lastTimestampMs: number;
}

export class VehicleKalmanFilter {
  // Measurement noise variance (GPS uncertainty in degrees, ~5-15 meters)
  private readonly R: number = 0.00005;
  // Process noise variance (vehicle acceleration uncertainty)
  private readonly Q: number = 0.00001;

  // In-memory filter state per patient/ambulance
  private static readonly vehicleStates = new Map<string, KalmanState>();

  /**
   * Filters incoming noisy GPS coordinates and predicts smooth velocity-adjusted coordinates.
   */
  filter(
    patientId: string,
    measuredLat: number,
    measuredLng: number,
    timestampMs: number = Date.now(),
  ): { lat: number; lng: number; speedKmh: number; heading: number } {
    let state = VehicleKalmanFilter.vehicleStates.get(patientId);

    if (!state) {
      // Validate initial coordinate sanity
      const validLat = Number.isFinite(measuredLat) && Math.abs(measuredLat) <= 90 ? measuredLat : 0;
      const validLng = Number.isFinite(measuredLng) && Math.abs(measuredLng) <= 180 ? measuredLng : 0;

      // First point initialization
      state = {
        lat: validLat,
        lng: validLng,
        vLat: 0,
        vLng: 0,
        variance: this.R,
        lastTimestampMs: timestampMs,
      };
      VehicleKalmanFilter.vehicleStates.set(patientId, state);
      return { lat: validLat, lng: validLng, speedKmh: 0, heading: 0 };
    }

    // 0. Boundary Checks: Out-of-order or stale timestamps
    if (timestampMs <= state.lastTimestampMs) {
      return {
        lat: Number(state.lat.toFixed(6)),
        lng: Number(state.lng.toFixed(6)),
        speedKmh: 0,
        heading: 0,
      };
    }

    // 0b. Coordinate boundary sanity & Glitch/Teleport suppression
    if (
      !Number.isFinite(measuredLat) ||
      !Number.isFinite(measuredLng) ||
      Math.abs(measuredLat) > 90 ||
      Math.abs(measuredLng) > 180
    ) {
      return {
        lat: Number(state.lat.toFixed(6)),
        lng: Number(state.lng.toFixed(6)),
        speedKmh: 0,
        heading: 0,
      };
    }

    const dt = Math.max((timestampMs - state.lastTimestampMs) / 1000, 0.1); // Time delta in seconds

    // Suppress wild GPS telemetry spikes (> 55 km jump within 10 seconds)
    const dLatAbs = Math.abs(measuredLat - state.lat);
    const dLngAbs = Math.abs(measuredLng - state.lng);
    if ((dLatAbs > 0.5 || dLngAbs > 0.5) && dt < 10) {
      return {
        lat: Number(state.lat.toFixed(6)),
        lng: Number(state.lng.toFixed(6)),
        speedKmh: 0,
        heading: 0,
      };
    }

    // 1. Prediction Step (State Extrapolation)
    const predictedLat = state.lat + state.vLat * dt;
    const predictedLng = state.lng + state.vLng * dt;
    const predictedVariance = state.variance + this.Q * dt;

    // 2. Kalman Gain Calculation
    const K = predictedVariance / (predictedVariance + this.R);

    // 3. Update Step (Correction with measurement)
    const filteredLat = predictedLat + K * (measuredLat - predictedLat);
    const filteredLng = predictedLng + K * (measuredLng - predictedLng);

    // Velocity update
    const newVLat = (filteredLat - state.lat) / dt;
    const newVLng = (filteredLng - state.lng) / dt;

    // Covariance update
    const newVariance = (1 - K) * predictedVariance;

    // Persist updated state
    VehicleKalmanFilter.vehicleStates.set(patientId, {
      lat: filteredLat,
      lng: filteredLng,
      vLat: newVLat,
      vLng: newVLng,
      variance: newVariance,
      lastTimestampMs: timestampMs,
    });

    // Calculate heading and velocity magnitude (approximate km/h)
    const latMeters = newVLat * 111139;
    const lngMeters = newVLng * (111139 * Math.cos((filteredLat * Math.PI) / 180));
    const speedMs = Math.sqrt(latMeters * latMeters + lngMeters * lngMeters);
    const speedKmh = Math.round(speedMs * 3.6);

    let heading = (Math.atan2(lngMeters, latMeters) * 180) / Math.PI;
    if (heading < 0) heading += 360;

    return {
      lat: Number(filteredLat.toFixed(6)),
      lng: Number(filteredLng.toFixed(6)),
      speedKmh,
      heading: Math.round(heading),
    };
  }

  static clear(patientId: string): void {
    VehicleKalmanFilter.vehicleStates.delete(patientId);
  }
}

export const vehicleKalmanFilter = new VehicleKalmanFilter();
