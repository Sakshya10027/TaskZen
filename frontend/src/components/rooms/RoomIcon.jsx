import {
  Briefcase,
  Calendar,
  Code2,
  Compass,
  FolderKanban,
  Layers,
  Target,
  Terminal,
} from "lucide-react";

export const ROOM_ICON_OPTIONS = [
  { key: "layers", label: "Layers", icon: Layers },
  { key: "briefcase", label: "Work", icon: Briefcase },
  { key: "code", label: "Engineering", icon: Code2 },
  { key: "compass", label: "Strategy", icon: Compass },
  { key: "folder", label: "Project", icon: FolderKanban },
  { key: "target", label: "Goals", icon: Target },
  { key: "terminal", label: "Ops", icon: Terminal },
  { key: "calendar", label: "Sprint", icon: Calendar },
];

const ICON_MAP = Object.fromEntries(
  ROOM_ICON_OPTIONS.map((item) => [item.key, item.icon])
);

export default function RoomIcon({
  name = "layers",
  size = 18,
  strokeWidth = 1.5,
  className = "",
}) {
  const Icon = ICON_MAP[name] || Layers;
  return <Icon size={size} strokeWidth={strokeWidth} className={className} />;
}
