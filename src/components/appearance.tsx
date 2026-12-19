import { Sun, Moon, Monitor } from "lucide-react";
import { useId } from "react";
import { useTheme, type ThemeMode } from "../services/theme";
import { Panel } from "./shared";
const options = [
  {
    value: "light",
    label: "Light",
    icon: Sun,
    detail: "A bright, clear workspace.",
  },
  {
    value: "dark",
    label: "Dark",
    icon: Moon,
    detail: "A softer workspace for low light.",
  },
  {
    value: "system",
    label: "System",
    icon: Monitor,
    detail: "Follow your device appearance.",
  },
] as const;
export function ThemeControl() {
  const { preference, setTheme } = useTheme();
  const id = useId();
  const Icon = options.find((option) => option.value === preference)!.icon;
  return (
    <label className="theme-control" htmlFor={id}>
      <Icon size={16} aria-hidden="true" />
      <span className="sr-only">Appearance</span>
      <select
        aria-label="Appearance"
        id={id}
        value={preference}
        onChange={(event) => setTheme(event.target.value as ThemeMode)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
export function AppearancePanel() {
  const { preference, setTheme } = useTheme();
  return (
    <Panel
      title="Appearance"
      description="Choose how this browser looks. Available to every workspace role."
    >
      <div className="appearance-options" role="group" aria-label="Appearance">
        {options.map(({ value, label, icon: Icon, detail }) => (
          <button
            key={value}
            className="appearance-option"
            aria-pressed={preference === value}
            onClick={() => setTheme(value)}
          >
            <Icon size={23} aria-hidden="true" />
            <strong>{label}</strong>
            <small>{detail}</small>
          </button>
        ))}
      </div>
      <p style={{ margin: "18px 0 0", fontSize: 12 }}>
        Your choice is saved on this browser. System follows changes to your
        device theme.
      </p>
    </Panel>
  );
}
