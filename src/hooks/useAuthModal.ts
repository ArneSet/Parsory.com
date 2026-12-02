"use client";

import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import type { UserProfile } from "@/types/scan";

export interface OpenAuthModalOptions {
  reason?: string;
  onSuccess?: (user: UserProfile) => void | Promise<void>;
}

interface AuthModalContextValue {
  user: UserProfile | null;
  isLoading: boolean;
  isModalOpen: boolean;
  modalReason: string | null;
  openAuthModal: (options?: OpenAuthModalOptions) => void;
  closeAuthModal: () => void;
  refreshUser: () => Promise<UserProfile | null>;
  completeLogin: (user: UserProfile) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthModalContext = createContext<AuthModalContextValue | null>(null);

export function AuthModalProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(pathname !== "/access");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalReason, setModalReason] = useState<string | null>(null);
  const [pendingCallback, setPendingCallback] = useState<
    ((user: UserProfile) => void | Promise<void>) | null
  >(null);

  const refreshUser = useCallback(async (): Promise<UserProfile | null> => {
    try {
      const res = await fetch("/api/auth/me", { credentials: "same-origin" });
      if (!res.ok) {
        setUser(null);
        return null;
      }
      const data = (await res.json()) as {
        authenticated: boolean;
        user: UserProfile | null;
      };
      setUser(data.user ?? null);
      return data.user ?? null;
    } catch {
      setUser(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (pathname === "/access") {
      return;
    }
    let active = true;
    void fetch("/api/auth/me", { credentials: "same-origin" })
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) {
          setUser(null);
          return;
        }
        const data = (await res.json()) as {
          authenticated: boolean;
          user: UserProfile | null;
        };
        if (active) setUser(data.user ?? null);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [pathname]);

  const openAuthModal = useCallback((options?: OpenAuthModalOptions) => {
    setModalReason(options?.reason ?? null);
    setPendingCallback(() => options?.onSuccess ?? null);
    setIsModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsModalOpen(false);
    setModalReason(null);
    setPendingCallback(null);
  }, []);

  const completeLogin = useCallback(
    async (authenticatedUser: UserProfile) => {
      const cb = pendingCallback;
      setUser(authenticatedUser);
      setIsModalOpen(false);
      setModalReason(null);
      setPendingCallback(null);
      if (cb) {
        await cb(authenticatedUser);
      }
    },
    [pendingCallback],
  );

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "same-origin",
    });
    setUser(null);
  }, []);

  const contextValue = useMemo<AuthModalContextValue>(
    () => ({
      user,
      isLoading,
      isModalOpen,
      modalReason,
      openAuthModal,
      closeAuthModal,
      refreshUser,
      completeLogin,
      logout,
    }),
    [
      user,
      isLoading,
      isModalOpen,
      modalReason,
      openAuthModal,
      closeAuthModal,
      refreshUser,
      completeLogin,
      logout,
    ],
  );

  return createElement(
    AuthModalContext.Provider,
    { value: contextValue },
    children,
  );
}

export function useAuthModal(): AuthModalContextValue {
  const ctx = useContext(AuthModalContext);
  if (!ctx) {
    throw new Error("useAuthModal must be used inside <AuthModalProvider>");
  }
  return ctx;
}
