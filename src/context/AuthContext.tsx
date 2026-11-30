import React, { createContext, useContext, useState, useEffect } from 'react';
import { UserProfile, Language } from '../types/index.ts';
import { getSupabase, getSupabaseCredentials } from '../services/supabaseClient.ts';

interface AuthContextType {
  user: UserProfile | null;
  loading: boolean;
  supabaseConfigured: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  register: (fullName: string, email: string, password: string, preferredLanguage: Language) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  completeOnboarding: (data: Partial<UserProfile>) => Promise<boolean>;
  updateProfile: (data: Partial<UserProfile>) => Promise<boolean>;
  refreshConnectionStatus: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const LOCAL_USER_KEY = 'bioscience_local_user_session';
const LOCAL_CREDENTIALS_KEY = 'bioscience_local_auth_records';

interface LocalCredentialRecord {
  email: string;
  salt: string;
  passwordHash: string;
  profile: UserProfile;
}

async function hashLocalPassword(password: string, salt: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoder = new TextEncoder();
    const data = encoder.encode(`${salt}:${password}`);
    const digest = await window.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return '';
}

function generateSalt(): string {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return Date.now().toString(36);
}

function loadLocalCredentials(): Record<string, LocalCredentialRecord> {
  try {
    const raw = localStorage.getItem(LOCAL_CREDENTIALS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [supabaseConfigured, setSupabaseConfigured] = useState(false);

  const refreshConnectionStatus = () => {
    const creds = getSupabaseCredentials();
    setSupabaseConfigured(creds.isConfigured);
  };

  useEffect(() => {
    refreshConnectionStatus();
    const supabase = getSupabase();

    if (supabase) {
      supabase.auth.getSession().then(async ({ data: { session } }) => {
        if (session?.user) {
          const [{ data: profile, error }, { data: roleRow }] = await Promise.all([
            supabase.from('profiles').select('*').eq('id', session.user.id).single(),
            supabase.from('user_roles').select('role').eq('user_id', session.user.id).maybeSingle(),
          ]);

          const resolvedRole = (roleRow?.role as UserProfile['role']) || 'student';

          if (profile && !error) {
            setUser({
              id: profile.id,
              fullName: profile.full_name,
              email: profile.email,
              preferredLanguage: profile.preferred_language || 'en',
              state: profile.state,
              city: profile.city,
              educationLevel: profile.education_level,
              college: profile.college,
              currentYear: profile.current_year,
              graduationYear: profile.graduation_year,
              examGoals: [],
              learningGoals: [],
              onboardingCompleted: profile.onboarding_completed ?? false,
              role: resolvedRole,
            });
          } else {
            setUser({
              id: session.user.id,
              fullName: session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || 'Student',
              email: session.user.email || '',
              preferredLanguage: 'en',
              examGoals: [],
              learningGoals: [],
              onboardingCompleted: false,
              role: resolvedRole,
            });
          }
          setLoading(false);
        } else {
          setLoading(false);
        }
      });
    } else {
      try {
        const stored = localStorage.getItem(LOCAL_USER_KEY);
        if (stored) {
          setUser(JSON.parse(stored));
        }
      } catch (e) {
        console.warn('Failed to parse local user profile:', e);
      }
      setLoading(false);
    }
  }, []);

  const login = async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
    const cleanEmail = email.trim().toLowerCase();
    const supabase = getSupabase();
    if (supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
      if (error) {
        return { success: false, error: error.message };
      }
      if (data.user) {
        const [{ data: profile }, { data: roleRow }] = await Promise.all([
          supabase.from('profiles').select('*').eq('id', data.user.id).single(),
          supabase.from('user_roles').select('role').eq('user_id', data.user.id).maybeSingle(),
        ]);

        const loadedUser: UserProfile = {
          id: data.user.id,
          fullName: profile?.full_name || data.user.email?.split('@')[0] || 'Student',
          email: data.user.email || '',
          preferredLanguage: profile?.preferred_language || 'en',
          state: profile?.state,
          city: profile?.city,
          educationLevel: profile?.education_level,
          college: profile?.college,
          currentYear: profile?.current_year,
          graduationYear: profile?.graduation_year,
          examGoals: [],
          learningGoals: [],
          onboardingCompleted: profile?.onboarding_completed ?? false,
          role: (roleRow?.role as UserProfile['role']) || 'student',
        };
        setUser(loadedUser);
        return { success: true };
      }
    }

    // Local mode: require registered salted credential match
    if (!cleanEmail || !password) {
      return { success: false, error: 'Please enter a valid email and password' };
    }

    const records = loadLocalCredentials();
    const record = records[cleanEmail];
    if (!record) {
      return {
        success: false,
        error: 'No local scholar account found for that email. Please create an account first.',
      };
    }

    const candidateHash = await hashLocalPassword(password, record.salt);
    if (!candidateHash || candidateHash !== record.passwordHash) {
      return { success: false, error: 'Invalid email or password.' };
    }

    localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(record.profile));
    setUser(record.profile);
    return { success: true };
  };

  const register = async (
    fullName: string,
    email: string,
    password: string,
    preferredLanguage: Language
  ): Promise<{ success: boolean; error?: string }> => {
    const cleanEmail = email.trim().toLowerCase();
    const supabase = getSupabase();
    if (supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: { full_name: fullName, preferred_language: preferredLanguage },
        },
      });
      if (error) {
        return { success: false, error: error.message };
      }
      if (data.user) {
        await supabase.from('profiles').insert([
          {
            id: data.user.id,
            full_name: fullName,
            email: cleanEmail,
            preferred_language: preferredLanguage,
            onboarding_completed: false,
          },
        ]);
        const newUser: UserProfile = {
          id: data.user.id,
          fullName,
          email: cleanEmail,
          preferredLanguage,
          examGoals: [],
          learningGoals: [],
          onboardingCompleted: false,
          role: 'student',
        };
        setUser(newUser);
        return { success: true };
      }
    }

    if (!cleanEmail || password.length < 8) {
      return { success: false, error: 'Please provide a valid email and a password of at least 8 characters.' };
    }

    const records = loadLocalCredentials();
    if (records[cleanEmail]) {
      return { success: false, error: 'An account with this email already exists locally. Please sign in.' };
    }

    const salt = generateSalt();
    const passwordHash = await hashLocalPassword(password, salt);
    if (!passwordHash) {
      return { success: false, error: 'Browser cryptographic API is required for local account setup.' };
    }

    const newLocalUser: UserProfile = {
      id: 'local-usr-' + Date.now(),
      fullName: fullName.trim() || 'Biotech Scholar',
      email: cleanEmail,
      preferredLanguage,
      examGoals: [],
      learningGoals: [],
      onboardingCompleted: false,
      role: 'student',
    };

    records[cleanEmail] = {
      email: cleanEmail,
      salt,
      passwordHash,
      profile: newLocalUser,
    };
    localStorage.setItem(LOCAL_CREDENTIALS_KEY, JSON.stringify(records));
    localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(newLocalUser));
    setUser(newLocalUser);
    return { success: true };
  };

  const completeOnboarding = async (data: Partial<UserProfile>): Promise<boolean> => {
    if (!user) return false;

    const updatedUser: UserProfile = {
      ...user,
      ...data,
      onboardingCompleted: true,
    };

    const supabase = getSupabase();
    if (supabase) {
      await supabase
        .from('profiles')
        .update({
          state: updatedUser.state,
          city: updatedUser.city,
          education_level: updatedUser.educationLevel,
          college: updatedUser.college,
          current_year: updatedUser.currentYear,
          graduation_year: updatedUser.graduationYear,
          preferred_language: updatedUser.preferredLanguage,
          onboarding_completed: true,
        })
        .eq('id', user.id);

      if (updatedUser.examGoals?.length) {
        for (const code of updatedUser.examGoals) {
          await supabase.from('student_exam_preferences').upsert({
            user_id: user.id,
            exam_code: code,
          });
        }
      }
    } else {
      localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(updatedUser));
      const records = loadLocalCredentials();
      const key = updatedUser.email.toLowerCase();
      if (records[key]) {
        records[key].profile = updatedUser;
        localStorage.setItem(LOCAL_CREDENTIALS_KEY, JSON.stringify(records));
      }
    }

    setUser(updatedUser);
    return true;
  };

  const updateProfile = async (data: Partial<UserProfile>): Promise<boolean> => {
    if (!user) return false;
    const updated = { ...user, ...data };
    const supabase = getSupabase();
    if (supabase) {
      await supabase
        .from('profiles')
        .update({
          full_name: updated.fullName,
          state: updated.state,
          city: updated.city,
          education_level: updated.educationLevel,
          college: updated.college,
          current_year: updated.currentYear,
          graduation_year: updated.graduationYear,
          preferred_language: updated.preferredLanguage,
        })
        .eq('id', user.id);
    } else {
      localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(updated));
      const records = loadLocalCredentials();
      const key = updated.email.toLowerCase();
      if (records[key]) {
        records[key].profile = updated;
        localStorage.setItem(LOCAL_CREDENTIALS_KEY, JSON.stringify(records));
      }
    }
    setUser(updated);
    return true;
  };

  const logout = async () => {
    const supabase = getSupabase();
    if (supabase) {
      await supabase.auth.signOut();
    }
    localStorage.removeItem(LOCAL_USER_KEY);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        supabaseConfigured,
        login,
        register,
        logout,
        completeOnboarding,
        updateProfile,
        refreshConnectionStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
