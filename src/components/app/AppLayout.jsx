import { Link, useNavigate } from "@tanstack/react-router";
import { LayoutDashboard, LogOut, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { clearOwnerSession } from "@/lib/ownerAuth";

const NAV = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { to: "/mailboxes", label: "Mailboxes", icon: Mail },
];

export default function AppLayout({ children }) {
  const navigate = useNavigate();

  const signOut = () => {
    clearOwnerSession();
    navigate({ to: "/login" });
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5 sm:px-8">
          <Link to="/dashboard" className="font-display text-[20px] font-extrabold tracking-[-0.03em] text-foreground">
            Relay
          </Link>
          <nav className="flex items-center gap-1">
            {NAV.map((item) => (
              <Button key={item.to} asChild variant="ghost" size="sm" className="gap-1.5">
                <Link to={item.to} activeProps={{ className: "bg-muted text-foreground" }}>
                  <item.icon className="h-4 w-4" />
                  <span className="hidden sm:inline">{item.label}</span>
                </Link>
              </Button>
            ))}
            <Button variant="ghost" size="sm" onClick={signOut} className="gap-1.5 text-muted-foreground">
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </nav>
        </div>
      </header>
      <main className="pb-20 sm:pb-0">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-20 flex border-t border-border bg-background sm:hidden">
        {NAV.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            activeProps={{ className: "text-foreground" }}
            className="flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] text-muted-foreground"
          >
            <item.icon className="h-5 w-5" />
            {item.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
