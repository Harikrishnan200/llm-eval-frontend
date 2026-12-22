import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useState } from "react";
import { Routes, Route, NavLink, Link, useLocation } from "react-router-dom";
import {
  Activity,
  BrainCircuit,
  LayoutDashboard,
  Layers,
  Database,
  ClipboardList,
  Play,
  Trophy,
  Search,
  MessageSquare,
  Cpu,
  Settings as Gear,
  LogOut,
  Menu,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "./services/auth";
import { LoginForm } from "./components/form";
import { Button } from "./components/ui/button";
import {
  Overview,
  Models,
  ModelDetail,
  Datasets,
  DatasetDetail,
  Suites,
  Runs,
  RunDetail,
  Leaderboard,
  Explorer,
  Playground,
  Infrastructure,
  Settings,
  titles,
} from "./pages";
import Wizard from "./wizard";
import { ThemeControl } from "./components/appearance";
type NavItem = [string, string, import("lucide-react").LucideIcon];
const groups: { label: string; items: NavItem[] }[] = [
  {
    label: "Workspace",
    items: [
      ["/", "Overview", LayoutDashboard],
      ["/models", "Model registry", Layers],
      ["/datasets", "Datasets", Database],
      ["/suites", "Evaluation suites", ClipboardList],
    ],
  },
  {
    label: "Evaluation",
    items: [
      ["/new", "New evaluation", Play],
      ["/runs", "Evaluation runs", Activity],
      ["/leaderboard", "Leaderboard", Trophy],
      ["/explorer", "Result explorer", Search],
      ["/playground", "Playground history", MessageSquare],
    ],
  },
  {
    label: "Platform",
    items: [
      ["/infrastructure", "Kaggle infrastructure", Cpu],
      ["/settings", "Settings", Gear],
    ],
  },
];
export default function App() {
  const { user, login, signout } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [mobile, setMobile] = useState(
    () => window.matchMedia?.("(max-width: 760px)").matches || false,
  );
  useEffect(() => {
    const media = window.matchMedia?.("(max-width: 760px)");
    if (!media) return;
    const changed = () => {
      setMobile(media.matches);
      setOpen(false);
    };
    media.addEventListener("change", changed);
    return () => media.removeEventListener("change", changed);
  }, []);
  const cache = useQueryClient();
  if (!user)
    return (
      <main className="login">
        <section>
          <ThemeControl />
          <div className="brand">
            <BrainCircuit />
            <strong>llm-eval</strong>
          </div>
          <h1>Welcome to your workspace</h1>
          <p>Sign in to evaluate, inspect and compare your models.</p>
          <LoginForm onLogin={login} />
          <p className="muted">
            Use the account provisioned by your backend administrator.
          </p>
        </section>
      </main>
    );
  const sidebarContents = (
    <>
      <Link to="/" className="brand">
        <span>
          <BrainCircuit />
        </span>
        <div>
          <strong>llm-eval</strong>
          <small>AI EVALUATION PLATFORM</small>
        </div>
      </Link>
      <div className="workspace">
        <span>E</span>
        <div>
          <strong>Personal workspace</strong>
          <small>Research & benchmarking</small>
        </div>
      </div>
      <nav aria-label="Main navigation">
        {groups.map((g) => (
          <section key={g.label}>
            <h2>{g.label}</h2>
            {g.items.map(([path, label, Icon]) => (
              <NavLink
                key={path}
                to={path}
                end={path === "/"}
                onClick={() => setOpen(false)}
              >
                <Icon size={17} />
                {label}
              </NavLink>
            ))}
          </section>
        ))}
      </nav>
      <div className="sidebar-footer">
        <span className="dot" />
        Control plane | {user.role} | Workspace{" "}
        {user.workspace_id === "default" || !user.workspace_id
          ? "Default"
          : user.workspace_id.slice(0, 8)}
        <p>Kaggle batch execution only</p>
      </div>
    </>
  );
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <div className="app-shell">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        {mobile ? (
          <Dialog.Portal>
            <Dialog.Overlay className="nav-backdrop" />
            <Dialog.Content
              className="sidebar open"
              aria-describedby={undefined}
            >
              <Dialog.Title className="sr-only">
                Workspace navigation
              </Dialog.Title>
              <Dialog.Close className="nav-close" aria-label="Close navigation">
                Close
              </Dialog.Close>
              {sidebarContents}
            </Dialog.Content>
          </Dialog.Portal>
        ) : (
          <aside className="sidebar">{sidebarContents}</aside>
        )}

        <div className="workspace-main">
          <header className="topbar">
            <Dialog.Trigger asChild>
              <button className="mobile-menu" aria-label="Toggle navigation">
                <Menu />
              </button>
            </Dialog.Trigger>
            <div>
              Workspace <span>/</span>
              <strong>{titles[location.pathname] || "Details"}</strong>
            </div>
            <div className="top-actions">
              <ThemeControl />
              <Button variant="outline" asChild>
                <Link to="/new">+ New run</Link>
              </Button>
              <span className="avatar" title={user.email}>
                {user.email.slice(0, 2).toUpperCase()}
              </span>
              <Button
                variant="ghost"
                aria-label="Sign out"
                onClick={async () => {
                  await signout();
                  cache.clear();
                }}
              >
                <LogOut size={17} />
              </Button>
            </div>
          </header>
          <main id="main">
            <Routes>
              <Route path="/" element={<Overview />} />
              <Route path="/models" element={<Models />} />
              <Route path="/models/:id" element={<ModelDetail />} />
              <Route path="/datasets" element={<Datasets />} />
              <Route path="/datasets/:id" element={<DatasetDetail />} />
              <Route path="/suites" element={<Suites />} />
              <Route path="/new" element={<Wizard />} />
              <Route path="/runs" element={<Runs />} />
              <Route path="/runs/:id" element={<RunDetail />} />
              <Route path="/leaderboard" element={<Leaderboard />} />
              <Route path="/explorer" element={<Explorer />} />
              <Route path="/playground" element={<Playground />} />
              <Route path="/infrastructure" element={<Infrastructure />} />
              <Route path="/settings" element={<Settings />} />
              <Route
                path="*"
                element={
                  <>
                    <h1>Page not found</h1>
                    <Link to="/">Return to overview</Link>
                  </>
                }
              />
            </Routes>
          </main>
        </div>
      </div>
    </Dialog.Root>
  );
}
