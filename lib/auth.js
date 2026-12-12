import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { supabase } from './supabase';

const AuthContext = createContext(null);

const EMPTY = { loading: true, session: null, profile: null, clinic: null, membership: null };

export function AuthProvider({ children }) {
  const [state, setState] = useState(EMPTY);
  const sessionRef = useRef(null);

  const load = useCallback(async (session) => {
    if (!session) {
      setState({ ...EMPTY, loading: false });
      return;
    }
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .maybeSingle();

      let clinic = null;
      let membership = null;
      if (profile?.role === 'staff' && profile.clinic_id) {
        const { data } = await supabase.from('clinics').select('*').eq('id', profile.clinic_id).maybeSingle();
        clinic = data;
      } else if (profile) {
        // The member's clinic = their latest membership
        const { data } = await supabase
          .from('memberships')
          .select('*, clinic:clinics(*)')
          .eq('owner_id', profile.id)
          .order('expires_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        membership = data;
        clinic = data?.clinic ?? null;
      }
      setState({ loading: false, session, profile, clinic, membership });
    } catch (e) {
      console.log('Profile load failed', e?.message);
      setState({ loading: false, session, profile: null, clinic: null, membership: null });
    }
  }, []);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      // Token refreshes don't need a reload
      if (event === 'TOKEN_REFRESHED' && sessionRef.current?.user?.id === session?.user?.id) {
        sessionRef.current = session;
        return;
      }
      sessionRef.current = session;
      setState((s) => ({ ...s, loading: true, session }));
      // Run outside the auth callback (recommended by Supabase)
      setTimeout(() => load(session), 0);
    });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  const refresh = useCallback(() => load(sessionRef.current), [load]);
  const signOut = useCallback(() => supabase.auth.signOut(), []);

  const isMember = Boolean(state.membership && new Date(state.membership.expires_at) > new Date());
  const isAdmin = state.profile?.staff_role === 'admin';

  return (
    <AuthContext.Provider value={{ ...state, isMember, isAdmin, refresh, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
