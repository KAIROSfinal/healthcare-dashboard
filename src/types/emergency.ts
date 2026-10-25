export interface EmergencyIncident {
  id?: string;
  incidentId?: string;
  patientId: string;
  location: {
    lat: number;
    lng: number;
  };
  hospitalName: string;
  etaMinutes: number | null;
  status?: string;
  paramedicId?: string;
  paramedic_id?: string;
  timestamp?: string;
  requires_icu?: boolean;
  required_specialty?: string;
  assigned_doctor_id?: string;
  allocated_resources?: string[];
  is_demo?: boolean;
  isDemo?: boolean;
  medical_notes?: string;
  medicalNotes?: string;
}
