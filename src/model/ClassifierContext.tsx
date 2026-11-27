import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';

import type { Prediction } from './classifier';

export type ClassifierState =
  | { status: 'loading' }
  | { status: 'ready'; predict: (text: string) => Promise<Prediction> }
  | { status: 'error'; message: string };

const ClassifierContext = createContext<ClassifierState>({ status: 'loading' });

export function useClassifier(): ClassifierState {
  return useContext(ClassifierContext);
}

/** Loads the on-device model once at startup and shares it with every screen. */
export function ClassifierProvider({
  children,
  load,
}: {
  children: ReactNode;
  load: () => Promise<{ predict: (text: string) => Promise<Prediction> }>;
}) {
  const [state, setState] = useState<ClassifierState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    load()
      .then((classifier) => {
        if (!cancelled) setState({ status: 'ready', predict: (t) => classifier.predict(t) });
      })
      .catch((error: unknown) => {
        if (!cancelled) setState({ status: 'error', message: String(error) });
      });
    return () => {
      cancelled = true;
    };
  }, [load]);

  return <ClassifierContext.Provider value={state}>{children}</ClassifierContext.Provider>;
}

/** For tests and previews. */
export function StaticClassifierProvider({
  value,
  children,
}: {
  value: ClassifierState;
  children: ReactNode;
}) {
  return <ClassifierContext.Provider value={value}>{children}</ClassifierContext.Provider>;
}
