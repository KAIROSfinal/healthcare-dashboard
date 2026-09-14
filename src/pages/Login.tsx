import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

interface LoginProps {
  onLoginSuccess?: (token: string, hospitalId: string) => void;
}

export default function Login({ onLoginSuccess }: LoginProps) {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      if (data.session && data.user) {
        localStorage.setItem("access_token", data.session.access_token);
        localStorage.setItem("hospital_user_id", data.user.id);
        onLoginSuccess?.(data.session.access_token, data.user.id);
        navigate("/dashboard");
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Invalid emergency trauma credentials";
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const fillDemoFacility = (facilityEmail: string) => {
    setEmail(facilityEmail);
    setPassword("KairosEmergency2026!");
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-4 font-sans relative overflow-hidden">
      {/* Background Decorator */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-red-600/10 rounded-full blur-3xl" />

      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl z-10">
        <div className="flex flex-col items-center mb-8">
          <div className="h-12 w-12 rounded-2xl bg-red-600 flex items-center justify-center shadow-lg shadow-red-600/30 mb-3">
            <span className="text-2xl">⚡</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-white">KAIROS COMMAND</h1>
          <p className="text-xs font-semibold text-slate-400 mt-1 uppercase tracking-wider">
            Trauma Center & Telemetry Gateway
          </p>
        </div>

        {errorMessage && (
          <div className="mb-6 rounded-xl border border-red-500/50 bg-red-950/50 p-3.5 text-xs font-medium text-red-200">
            ⚠️ {errorMessage}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Authorized Clinician Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="trauma-director@hospital.org"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500 transition"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Access Secret
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500 transition"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full rounded-xl bg-blue-600 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-500 disabled:opacity-50 transition"
          >
            {isLoading ? "Authenticating Session..." : "Enter Command Center"}
          </button>
        </form>

        <div className="mt-8 border-t border-slate-800 pt-6">
          <p className="text-center text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-3">
            Quick Facility Select (Demo Mode)
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => fillDemoFacility("apollo-er@kairos.health")}
              className="rounded-lg border border-slate-800 bg-slate-950 p-2 text-left text-xs font-semibold text-slate-300 hover:border-slate-700 transition"
            >
              🏥 Apollo Trauma ER
            </button>
            <button
              type="button"
              onClick={() => fillDemoFacility("general-hospital@kairos.health")}
              className="rounded-lg border border-slate-800 bg-slate-950 p-2 text-left text-xs font-semibold text-slate-300 hover:border-slate-700 transition"
            >
              🏥 General Hospital
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
