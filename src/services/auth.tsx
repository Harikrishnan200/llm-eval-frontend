import {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  api,
  hasPendingLogout,
  ApiError,
  loginSession,
  logout,
  renewSession,
  sessionGeneration,
} from "./api";
type User = {
  id: string;
  email: string;
  role: "admin" | "evaluator" | "viewer";
  workspace_id?: string;
};
const Context = createContext<{
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  signout: () => Promise<void>;
}>({ user: null, login: async () => {}, signout: async () => {} });
let bootstrap: { generation: number; promise: Promise<User | null> } | null =
  null;
function restore() {
  const generation = sessionGeneration();
  if (bootstrap?.generation === generation) return bootstrap.promise;
  const promise = (async () => {
    try {
      await renewSession();
      const user = await api<User>("/auth/me");
      return generation === sessionGeneration() ? user : null;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null;
      throw error;
    }
  })();
  bootstrap = { generation, promise };
  promise
    .finally(() => {
      if (bootstrap?.promise === promise) bootstrap = null;
    })
    .catch(() => {});
  return promise;
}
export function AuthProvider({ children }: { children: ReactNode }) {
  const cache = useQueryClient();
  const operation = useRef(0);
  const [user, setUser] = useState<User | null>(null);
  const [phase, setPhase] = useState<"restoring" | "ready" | "error">(
    "restoring",
  );
  const [failure, setFailure] = useState<"restore" | "logout">("restore");
  const [error, setError] = useState("");
  async function retry() {
    const attempt = ++operation.current;
    setPhase("restoring");
    try {
      if (failure === "logout") {
        await logout();
        setUser(null);
      } else {
        const value = await restore();
        if (attempt === operation.current) setUser(value);
      }
      if (failure === "logout" || attempt === operation.current)
        setPhase("ready");
    } catch {
      if (failure !== "logout" && attempt !== operation.current) return;
      setError(
        failure === "logout"
          ? "Could not finish signing out. Check your connection and retry."
          : "Could not restore your session. Check your connection and retry.",
      );
      setPhase("error");
    }
  }
  useEffect(() => {
    let active = true;
    const load = () => {
      if (hasPendingLogout()) {
        setFailure("logout");
        setError(
          "Could not finish signing out. Check your connection and retry.",
        );
        setPhase("error");
        return;
      }
      const attempt = ++operation.current;
      setPhase("restoring");
      restore()
        .then((value) => {
          if (active && attempt === operation.current) {
            setUser(value);
            setPhase("ready");
          }
        })
        .catch(() => {
          if (active && attempt === operation.current) {
            setFailure("restore");
            setError(
              "Could not restore your session. Check your connection and retry.",
            );
            setPhase("error");
          }
        });
    };
    const ended = () => {
      operation.current++;
      cache.clear();
      setUser(null);
      setPhase("ready");
    };
    const ending = () => {
      operation.current++;
      cache.clear();
      setUser(null);
      setPhase("restoring");
    };
    const pending = () => {
      operation.current++;
      cache.clear();
      setUser(null);
      setFailure("logout");
      setError("Sign out is pending. Retry to finish signing out.");
      setPhase("error");
    };
    const changed = () => {
      cache.clear();
      setUser(null);
      load();
    };
    window.addEventListener("session-ending", ending);
    window.addEventListener("session-logout-pending", pending);
    window.addEventListener("session-expired", ended);
    window.addEventListener("session-changed", changed);
    load();
    return () => {
      active = false;
      window.removeEventListener("session-ending", ending);
      window.removeEventListener("session-logout-pending", pending);
      window.removeEventListener("session-expired", ended);
      window.removeEventListener("session-changed", changed);
    };
  }, [cache]);
  if (phase !== "ready")
    return (
      <main className="login">
        <section aria-live="polite">
          <h1>
            {phase === "restoring"
              ? "Restoring your workspace"
              : "Connection needed"}
          </h1>
          {phase === "restoring" ? (
            <p role="status">Checking your saved session...</p>
          ) : (
            <>
              <p role="alert">{error}</p>
              <button className="button primary" onClick={retry}>
                Retry{" "}
                {failure === "logout" ? "sign out" : "session restoration"}
              </button>
            </>
          )}
        </section>
      </main>
    );
  return (
    <Context.Provider
      value={{
        user,
        login: async (email, password) => {
          cache.clear();
          await loginSession(email, password);
          const generation = sessionGeneration();
          const value = await api<User>("/auth/me");
          if (generation === sessionGeneration()) setUser(value);
        },
        signout: async () => {
          try {
            await logout();
            cache.clear();
            setUser(null);
          } catch {
            setFailure("logout");
            setError(
              "Could not finish signing out. Check your connection and retry.",
            );
            setPhase("error");
          }
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}
export const useAuth = () => useContext(Context);
