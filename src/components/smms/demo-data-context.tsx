import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { campusDateKey, FEEDBACK_KEY } from "@/lib/simulation";
import { buildHistory, type HistoryDay } from "@/lib/insights";
import { parseFeedback, seedFeedback, type FeedbackEntry } from "@/lib/feedback";
import {
  WASTAGE_LOG_KEY,
  parseStaffLogs,
  simulateWastage,
  type StaffLog,
  type WastageRecord,
} from "@/lib/wastage";
import { useSimulation } from "./simulation-context";
import { useMenuData } from "./menu-context";

type DemoData = {
  todayKey: string | null;
  /** Simulated footfall for the 4 weeks before today. */
  history: readonly HistoryDay[];
  /** Seeded + this browser's feedback. */
  feedback: readonly FeedbackEntry[];
  ownFeedback: readonly FeedbackEntry[];
  wastage: readonly WastageRecord[];
  staffLogs: readonly StaffLog[];
  storageError: boolean;
  addFeedback: (entry: FeedbackEntry) => void;
  addStaffLog: (log: StaffLog) => void;
  resetDemoData: () => void;
};
const Context = createContext<DemoData | null>(null);

function load<T>(key: string, parse: (value: unknown) => T[]): T[] {
  const raw = localStorage.getItem(key);
  return raw ? parse(JSON.parse(raw)) : [];
}

export function DemoDataProvider({ children }: { children: ReactNode }) {
  const { now, durations, settings, resetSimulationData } = useSimulation();
  const { data: menu } = useMenuData();
  const [ownFeedback, setOwnFeedback] = useState<FeedbackEntry[]>([]);
  const [staffLogs, setStaffLogs] = useState<StaffLog[]>([]);
  const [storageError, setStorageError] = useState(false);

  useEffect(() => {
    try {
      setOwnFeedback(load(FEEDBACK_KEY, parseFeedback));
      setStaffLogs(load(WASTAGE_LOG_KEY, parseStaffLogs));
    } catch {
      setStorageError(true);
    }
  }, []);

  const todayKey = now ? campusDateKey(now) : null;
  const history = useMemo(
    () => (todayKey ? buildHistory(todayKey, durations, settings) : []),
    [todayKey, durations, settings],
  );
  const seeded = useMemo(() => (todayKey ? seedFeedback(todayKey, menu) : []), [todayKey, menu]);
  const feedback = useMemo(() => [...seeded, ...ownFeedback], [seeded, ownFeedback]);
  const wastage = useMemo(
    () => simulateWastage(history, feedback, staffLogs),
    [history, feedback, staffLogs],
  );

  const persist = (key: string, value: unknown) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  };
  const addFeedback = (entry: FeedbackEntry) => {
    const next = [...ownFeedback, entry];
    setOwnFeedback(next);
    persist(FEEDBACK_KEY, next);
  };
  const addStaffLog = (log: StaffLog) => {
    const next = [...staffLogs, log];
    setStaffLogs(next);
    persist(WASTAGE_LOG_KEY, next);
  };
  const resetDemoData = () => {
    resetSimulationData();
    setOwnFeedback([]);
    setStaffLogs([]);
    try {
      localStorage.removeItem(FEEDBACK_KEY);
      localStorage.removeItem(WASTAGE_LOG_KEY);
    } catch {
      setStorageError(true);
    }
  };

  return (
    <Context.Provider
      value={{
        todayKey,
        history,
        feedback,
        ownFeedback,
        wastage,
        staffLogs,
        storageError,
        addFeedback,
        addStaffLog,
        resetDemoData,
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function useDemoData() {
  const value = useContext(Context);
  if (!value) throw new Error("DemoDataProvider required");
  return value;
}
