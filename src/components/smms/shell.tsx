import { Link, Outlet, useLocation } from "@tanstack/react-router";
import {
  Home,
  Utensils,
  ChartNoAxesCombined,
  MessageSquare,
  Leaf,
  ScanLine,
  Settings,
  ChevronDown,
  LogOut,
  GraduationCap,
  MapPin,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { useSession } from "./session";
import { Brand, Login, PrototypePill } from "./login";
import { SimulationProvider } from "./simulation-context";
import { DemoControls } from "./demo-controls";
const navigation = [
  { to: "/", label: "Home", icon: Home },
  { to: "/menu", label: "Menu", icon: Utensils },
  { to: "/insights", label: "Insights", icon: ChartNoAxesCombined },
  { to: "/feedback", label: "Feedback", icon: MessageSquare },
  { to: "/wastage", label: "Wastage", icon: Leaf },
  { to: "/scanner", label: "Scanner Kiosk", short: "Scanner", icon: ScanLine },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;
export function AppShell() {
  return (
    <SimulationProvider>
      <AppShellContent />
    </SimulationProvider>
  );
}
function AppShellContent() {
  const { session, ready, logout, setRole } = useSession();
  const { pathname } = useLocation();
  if (!ready)
    return (
      <div className="grid min-h-screen place-items-center">
        <Brand />
      </div>
    );
  if (!session) return <Login />;
  const name = session.email.split("@")[0] ?? "student";
  const page = navigation.find((item) => item.to === pathname)?.label ?? "SMMS";
  return (
    <div>
      <aside className="app-sidebar">
        <div className="px-3">
          <Brand />
        </div>
        <p className="mt-10 mb-3 px-4 text-[10px] font-semibold tracking-widest text-muted-foreground">
          YOUR CAMPUS DINING
        </p>
        <nav className="space-y-1" aria-label="Main navigation">
          {navigation.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className={`nav-link ${pathname === to ? "active" : ""}`}
              aria-current={pathname === to ? "page" : undefined}
            >
              <Icon size={19} strokeWidth={1.8} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto px-3">
          <div className="rounded-xl bg-secondary p-4">
            <Leaf size={22} className="text-primary" />
            <p className="mt-3 text-sm font-semibold text-primary">Good food. Less waste.</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Small choices.
              <br />A healthier campus.
            </p>
          </div>
          <div className="mt-6 flex items-center gap-2 text-[11px] text-muted-foreground">
            <MapPin size={13} />
            IIM Kozhikode, Kerala
          </div>
        </div>
      </aside>
      <div className="app-main">
        <header className="app-header">
          <div className="hidden sm:block">
            <p className="text-sm font-semibold">{page}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">Smart Mess Management System</p>
          </div>
          <div className="sm:hidden">
            <span className="font-display text-xl font-bold text-primary">
              SMMS<span className="text-saffron">.</span>
            </span>
          </div>
          <div className="flex items-center gap-5">
            <PrototypePill />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="h-auto gap-2.5 px-0 sm:px-2"
                  aria-label="Profile menu"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-secondary text-sm font-semibold text-primary">
                    {name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="hidden text-left sm:block">
                    <span className="block max-w-32 truncate text-xs font-semibold capitalize">
                      {name}
                    </span>
                    <span className="mt-1 block text-[10px] text-muted-foreground">
                      {session.role}
                    </span>
                  </span>
                  <ChevronDown className="hidden sm:block" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64 p-2">
                <DropdownMenuLabel className="break-all text-xs">{session.email}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-xs text-muted-foreground">
                  View as
                </DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={session.role}
                  onValueChange={(value) => {
                    if (value === "Student" || value === "Mess Staff") setRole(value);
                  }}
                >
                  <DropdownMenuRadioItem value="Student">Student</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="Mess Staff">Mess Staff</DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={logout}>
                  <LogOut />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main className="page-content fade-in">
          <Outlet />
        </main>
        <footer className="hidden px-[42px] pb-7 text-[11px] text-muted-foreground sm:flex sm:justify-between">
          <span>SMMS · IIM Kozhikode</span>
          <span className="flex items-center gap-1.5">
            <GraduationCap size={13} />
            Thoughtful dining, together.
          </span>
        </footer>
      </div>
      <DemoControls />
      <nav className="mobile-tabs" aria-label="Mobile navigation">
        {navigation.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className={`mobile-tab ${pathname === item.to ? "active" : ""}`}
            aria-current={pathname === item.to ? "page" : undefined}
          >
            <item.icon size={20} strokeWidth={1.8} />
            {"short" in item ? item.short : item.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
