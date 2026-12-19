import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { api, post, setTokens, logout, type Tokens } from "./api";
type User = {
  id: string;
  email: string;
  role: "admin" | "evaluator" | "viewer";
};
const Context = createContext<{
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  signout: () => Promise<void>;
}>({ user: null, login: async () => {}, signout: async () => {} });
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    const expired = () => setUser(null);
    window.addEventListener("session-expired", expired);
    return () => window.removeEventListener("session-expired", expired);
  }, []);
  return (
    <Context.Provider
      value={{
        user,
        login: async (email, password) => {
          setTokens(await post<Tokens>("/auth/login", { email, password }));
          setUser(await api<User>("/auth/me"));
        },
        signout: async () => {
          await logout();
          setUser(null);
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}
export const useAuth = () => useContext(Context);
