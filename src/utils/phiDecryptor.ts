import { api } from "../services/api";

export interface DecryptedVitals {
  heartRate: string;
  bloodPressure: string;
  spo2: string;
  patientWeight?: number;
}

// Caches keys so we don't spam the backend
const keyCache: Record<string, CryptoKey> = {};

async function fetchAndImportKey(incidentId: string): Promise<CryptoKey> {
  if (keyCache[incidentId]) {
    return keyCache[incidentId];
  }

  const res = await api.get(`/api/v1/sos/incident/${incidentId}/key`);
  const hex = res.data.key;
  
  const keyBytes = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    keyBytes[i] = parseInt(hex.substr(i * 2, 2), 16);
  }

  const cryptoKey = await window.crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"]
  );

  keyCache[incidentId] = cryptoKey;
  return cryptoKey;
}

export async function decryptTelemetryPayload(
  incidentId: string,
  rawHeartRateField: string,
): Promise<DecryptedVitals | null> {
  if (!rawHeartRateField || !rawHeartRateField.startsWith('ENC:')) {
    return null;
  }

  try {
    const parts = rawHeartRateField.split(':');
    if (parts.length < 3) return null;

    const cipherText = parts[1];
    const ivHex = parts[2];

    const cryptoKey = await fetchAndImportKey(incidentId);

    // Parse IV
    const ivBytes = new Uint8Array(
      ivHex.match(/.{1,2}/g)?.map((byte) => parseInt(byte, 16)) || [],
    );

    // Decode Base64 ciphertext
    const binary = atob(cipherText);
    const cipherBytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      cipherBytes[i] = binary.charCodeAt(i);
    }

    // Decrypt AES-GCM
    const decryptedBuffer = await window.crypto.subtle.decrypt(
      { name: "AES-GCM", iv: ivBytes },
      cryptoKey,
      cipherBytes
    );

    const dec = new TextDecoder();
    const decodedJson = dec.decode(decryptedBuffer);
    return JSON.parse(decodedJson) as DecryptedVitals;
  } catch (err) {
    console.warn('[PhiDecryptor] Failed to decrypt incoming telemetry stream:', err);
    return null;
  }
}
