import React, { createContext, useContext, useState, useCallback } from 'react';
import { type InCallScenario, DEFAULT_CALL_SCENARIOS } from '../data/callScenarios';

interface CallContextType {
  isCallOpen: boolean;
  activeScenario: InCallScenario | null;
  startCall: (scenario?: InCallScenario) => void;
  endCall: () => void;
}

const CallContext = createContext<CallContextType | null>(null);

export function CallProvider({ children }: { children: React.ReactNode }) {
  const [isCallOpen, setIsCallOpen] = useState(false);
  const [activeScenario, setActiveScenario] = useState<InCallScenario | null>(null);

  const startCall = useCallback((scenario?: InCallScenario) => {
    setActiveScenario(scenario || DEFAULT_CALL_SCENARIOS[0]);
    setIsCallOpen(true);
  }, []);

  const endCall = useCallback(() => {
    setIsCallOpen(false);
    setActiveScenario(null);
  }, []);

  return (
    <CallContext.Provider value={{ isCallOpen, activeScenario, startCall, endCall }}>
      {children}
    </CallContext.Provider>
  );
}

// oxlint-disable-next-line react/only-export-components
export function useCall() {
  const context = useContext(CallContext);
  if (!context) {
    throw new Error('useCall must be used within a CallProvider');
  }
  return context;
}
