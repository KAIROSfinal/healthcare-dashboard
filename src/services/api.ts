import axios from "axios";

export const api = axios.create({
  baseURL:
    process.env.EXPO_PUBLIC_API_URL || "https://api-gateway-971g.onrender.com",
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});