import { useState } from "react";
import { AppShell } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { Outlet, useNavigate } from "react-router-dom";
import Cookies from "js-cookie";
import NavbarNested from "./navbar/NavbarNested";
import { MobileHeader } from "./mobile/MobileHeader";
import { MobileBottomNav } from "./mobile/MobileBottomNav";

export default function Layout() {
  const isMobile = useMediaQuery('(max-width: 768px)');
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    Cookies.remove("token", { path: "/" });
    Cookies.remove("role", { path: "/" });
    Cookies.remove("name", { path: "/" });
    navigate("/", { replace: true });
    window.location.reload(); 
  };

  return (
    <AppShell
      padding="md"
      header={{ height: 60, collapsed: !isMobile }}
      navbar={{ 
        width: desktopCollapsed ? 60 : 260, 
        breakpoint: "sm",
        collapsed: { mobile: true, desktop: false }
      }}
    >
      <AppShell.Header>
        <MobileHeader onLogout={handleLogout} />
      </AppShell.Header>

      <AppShell.Navbar>
        <NavbarNested collapsed={desktopCollapsed} onToggle={() => setDesktopCollapsed(!desktopCollapsed)} />
      </AppShell.Navbar>

      <AppShell.Main pb={isMobile ? 80 : 0}>
        <Outlet />
      </AppShell.Main>

      {isMobile && <MobileBottomNav />}
    </AppShell>
  );
}
