import React, { createContext, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

interface AuthContextType {
  session: Session | null;
  user: User | null;
  accessToken: string | null;
  hospitalUserId: string | null;
  isAuthLoading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  accessToken: null,
  hospitalUserId: null,
  isAuthLoading: true,
  signOut: async () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session: activeSession } }) => {
      setSession(activeSession);
      if (activeSession) {
        localStorage.setItem('access_token', activeSession.access_token);
        localStorage.setItem('hospital_user_id', activeSession.user.id);
      } else {
        localStorage.removeItem('access_token');
        localStorage.removeItem('hospital_user_id');
      }
      setIsAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, activeSession) => {
      setSession(activeSession);
      if (activeSession) {
        localStorage.setItem('access_token', activeSession.access_token);
        localStorage.setItem('hospital_user_id', activeSession.user.id);
      } else {
        localStorage.removeItem('access_token');
        localStorage.removeItem('hospital_user_id');
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    try {
      await supabase.auth.signOut();
    } finally {
      setSession(null);
      localStorage.removeItem('access_token');
      localStorage.removeItem('hospital_user_id');
    }
  };

  const user = session?.user ?? null;
  const accessToken = session?.access_token ?? null;
  const hospitalUserId = user?.id ?? null;

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        accessToken,
        hospitalUserId,
        isAuthLoading,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
