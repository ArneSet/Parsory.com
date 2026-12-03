"use client";

import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export interface AccessGateInitialState {
  gateEnabled: boolean;
  unlocked: boolean;
  hasEmailWhitelist: boolean;
  hasInviteCodes: boolean;
}

export interface OpenAccessGateModalOptions {
  reason?: string;
  onUnlocked?: () => void | Promise<void>;
}

interface AccessGateContextValue {
  gateEnabled: boolean;
  unlocked: boolean;
  isLocked: boolean;
  hasEmailWhitelist: boolean;
  hasInviteCodes: boolean;
  isModalOpen: boolean;
  modalReason: string | null;
  openAccessGateModal: (options?: OpenAccessGateModalOptions) => void;
  closeAccessGateModal: () => void;
  completeUnlock: () => Promise<void>;
  markLocked: () => void;
}

const AccessGateContext = createContext<AccessGateContextValue | null>(null);

export function AccessGateProvider({
  initialState,
  children,
}: {
  initialState: AccessGateInitialState;
  children: ReactNode;
}) {
  const [unlocked, setUnlocked] = useState(
    !initialState.gateEnabled || initialState.unlocked,
  );
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalReason, setModalReason] = useState<string | null>(null);
  const [pendingCallback, setPendingCallback] = useState<
    (() => void | Promise<void>) | null
  >(null);

  const isLocked = initialState.gateEnabled && !unlocked;

  const openAccessGateModal = useCallback((options?: OpenAccessGateModalOptions) => {
    setModalReason(options?.reason ?? null);
    setPendingCallback(() => options?.onUnlocked ?? null);
    setIsModalOpen(true);
  }, []);

  const closeAccessGateModal = useCallback(() => {
    setIsModalOpen(false);
    setModalReason(null);
    setPendingCallback(null);
  }, []);

  const completeUnlock = useCallback(async () => {
    const cb = pendingCallback;
    setUnlocked(true);
    setIsModalOpen(false);
    setModalReason(null);
    setPendingCallback(null);
    if (cb) {
      await cb();
    }
  }, [pendingCallback]);

  const markLocked = useCallback(() => {
    setUnlocked(false);
  }, []);

  const value = useMemo<AccessGateContextValue>(
    () => ({
      gateEnabled: initialState.gateEnabled,
      unlocked,
      isLocked,
      hasEmailWhitelist: initialState.hasEmailWhitelist,
      hasInviteCodes: initialState.hasInviteCodes,
      isModalOpen,
      modalReason,
      openAccessGateModal,
      closeAccessGateModal,
      completeUnlock,
      markLocked,
    }),
    [
      initialState.gateEnabled,
      initialState.hasEmailWhitelist,
      initialState.hasInviteCodes,
      unlocked,
      isLocked,
      isModalOpen,
      modalReason,
      openAccessGateModal,
      closeAccessGateModal,
      completeUnlock,
      markLocked,
    ],
  );

  return createElement(AccessGateContext.Provider, { value }, children);
}

export function useAccessGate(): AccessGateContextValue {
  const ctx = useContext(AccessGateContext);
  if (!ctx) {
    throw new Error("useAccessGate must be used inside <AccessGateProvider>");
  }
  return ctx;
}
