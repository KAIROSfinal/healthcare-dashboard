export interface EmergencyIncident {
  patientId: string;
  location: {
    lat: number;
    lng: number;
  };
  hospitalName: string;
  etaMinutes: number | null;
  status?: string;
  timestamp?: string;
  requires_icu?: boolean;
  required_specialty?: string;
  assigned_doctor_id?: string;
  allocated_resources?: string[];
}