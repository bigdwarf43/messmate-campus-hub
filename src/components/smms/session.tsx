import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { SESSION_KEY, isInstitutionalEmail, type Role } from "@/lib/smms-config";
type Session = { email: string; role: Role };
type SessionContext = {
  session: Session | null;
  ready: boolean;
  login: (email: string) => void;
  logout: () => void;
  setRole: (role: Role) => void;
};
const Context = createContext<SessionContext | null>(null);
export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) {
        const value: unknown = JSON.parse(raw);
        if (
          typeof value === "object" &&
          value !== null &&
          "email" in value &&
          typeof value.email === "string" &&
          isInstitutionalEmail(value.email)
        )
          setSession({
            email: value.email,
            role: "role" in value && value.role === "Mess Staff" ? "Mess Staff" : "Student",
          });
      }
    } catch {
      /* An unavailable or damaged session starts signed out. */
    }
    setReady(true);
  }, []);
  const save = (value: Session | null) => {
    setSession(value);
    try {
      if (value) localStorage.setItem(SESSION_KEY, JSON.stringify(value));
      else localStorage.removeItem(SESSION_KEY);
    } catch {
      /* This tab remains usable if browser storage is disabled. */
    }
  };
  return (
    <Context.Provider
      value={{
        session,
        ready,
        login: (email) => save({ email: email.trim().toLowerCase(), role: "Student" }),
        logout: () => save(null),
        setRole: (role) => {
          if (session) save({ ...session, role });
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useSession() {
  const value = useContext(Context);
  if (!value) throw new Error("SessionProvider is required");
  return value;
}
