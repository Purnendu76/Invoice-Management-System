import {
  IconDeviceDesktopAnalytics,
  IconFileInvoice,
  IconGauge,
  IconMenu2, // Added for toggle
  IconLogout,
  IconUsers,
} from "@tabler/icons-react";
import { Title, Tooltip, UnstyledButton, Button, Image, useComputedColorScheme  } from "@mantine/core";
import { MantineLogo } from "@mantinex/mantine-logo";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import classes from "./DoubleNavbar.module.css";
import { getUserRole } from "../../lib/utils/getUserRole";
import Cookies from "js-cookie";
import ThemeToggle from "../ThemeToggle";

// ✅ Utility to decode JWT
function parseJwt(token: string | undefined) {
  if (!token) return null;
  try {
    return JSON.parse(atob(token.split(".")[1]));
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  } catch (e) {
    return null;
  }
}

// Define props interface
interface NavbarNestedProps {
  collapsed?: boolean;
  onToggle?: () => void;
}

export default function NavbarNested({ collapsed = false, onToggle }: NavbarNestedProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const role = getUserRole();
  const computedColorScheme = useComputedColorScheme('light');
  // Internal state removed in favor of props

  const token = Cookies.get("token");
  const user = parseJwt(token); // ✅ Decode token
  const userName = user?.name || "User";
  // const userRole = user?.role || "Guest";
  const projectRole = user?.projectRole || (user?.role==="Admin" ? "Admin" : "No project assigned");

  // Set to true to hide the entire left aside (logo + icon bar)
  const hideAside = true;

  // ✅ Logout function
const handleLogout = () => {
  Cookies.remove("token", { path: "/" });
  Cookies.remove("role", { path: "/" });
  Cookies.remove("name", { path: "/" });
  navigate("/", { replace: true });
  window.location.reload(); 
};

  // ✅ Filter links based on role
  const mainLinksData = [
    // { icon: IconGauge, label: "Dashboard", path: "/dashboard" },
    { icon: IconGauge, label: "Dashboard", path: "/dashboard-2" },
    ...(role === "Admin"
      ? [
          { icon: IconFileInvoice, label: "Admin-Invoice", path: "/admin-invoice" },
          { icon: IconUsers, label: "Users", path: "/users" },
          { icon: IconDeviceDesktopAnalytics, label: "Projects", path: "/projects" },
          
        ]

      : (role === "accountant"
        ? [  {
            icon: IconDeviceDesktopAnalytics,
            label: "Accountant-Invoice",
            path: "/accountant-invoice",
          },
        ]

        : [  {
            icon: IconDeviceDesktopAnalytics,
            label: "User-Invoice",
            path: "/user-invoice",
          },
        ])),
  ];

  const active = mainLinksData.find(
    (link) => link.path === location.pathname
  )?.label;

  // Sidebar links: icon only (used when collapsed)
  const mainLinks = mainLinksData.map((link) => {
    const Icon = link.icon;
    return (
      <Tooltip
        label={link.label}
        position="right"
        withArrow
        transitionProps={{ duration: 0 }}
        key={link.label}
      >
        <NavLink
          to={link.path}
          className={({ isActive }) =>
            `${classes.mainLink} ${isActive ? classes.mainLinkActive : ""}`
          }
          style={({ isActive }) => ({
            width: "100%", // Fit container
            justifyContent: "center",
            marginBottom: 4,
            background: isActive ? "var(--mantine-color-blue-light)" : "transparent",
            color: isActive ? "var(--mantine-color-blue-light-color)" : "inherit",
          })}
        >
          <Icon size={24} stroke={2} />
        </NavLink>
      </Tooltip>
    );
  });

  // Title links: icon + label
  const links = mainLinksData.map((link) => {
    const Icon = link.icon;
    return (
      <NavLink
        to={link.path}
        key={link.label}
        className={({ isActive }) =>
          `${classes.link} ${isActive ? classes.linkActive : ""}`
        }
        style={({ isActive }) => ({
          display: "flex",
          alignItems: "center",
          gap: 8,
          background: isActive ? "#f0f4fa" : undefined,
          color: isActive ? "#1971c2" : undefined,
          borderRadius: isActive ? 8 : undefined,
          fontWeight: isActive ? 600 : undefined,
          boxShadow: isActive ? "0 1px 4px 0 rgba(25,113,194,0.07)" : undefined,
          transition: "background 0.2s, color 0.2s"
        })}
      >
        <Icon size={18} style={{ marginRight: 4 }} />
        {link.label}
      </NavLink>
    );
  });

  return (
    <nav 
      className={classes.navbar}
      // Fixed positioning removed; AppShell handles layout now
    >
      <div className={classes.wrapper}>
        {!hideAside && (
          <div className={classes.aside}>
            <div className={classes.logo}>
              <MantineLogo type="mark" size={30} />
            </div>
             Annu Projects Ltd.
          </div>
        )}

        <div className={classes.main} style={{ display: "flex", flexDirection: "column", height: "100%" }}>
          {/* Header Section */}
          {/* Header Section */}
          <div style={{
            padding: collapsed ? "10px 0" : "10px",
            background: computedColorScheme === 'dark' ? 'var(--mantine-color-dark-6)' : '#fff',
            borderBottom: computedColorScheme === 'dark' ? '1px solid var(--mantine-color-dark-4)' : '1px solid #e3e8ee',
            marginBottom: 8,
            display: "flex",
            alignItems: "center",
            justifyContent: collapsed ? "center" : "space-between"
          }}>
            {!collapsed && (
              <div
                style={{ display: "flex", alignItems: "center", minHeight: 48, cursor: "pointer", flex: 1 }}
                onClick={() => navigate('/dashboard-2')}
              >
                <Image
                  src="https://annuprojects.com/wp-content/uploads/2024/03/logo.png"
                  alt="Annu Logo"
                  height={26}
                  width={26}
                  fit="contain"
                  style={{width: 'auto', marginRight: 10}}
                />
                <span style={{ 
                  fontWeight: 500, 
                  fontSize: 20, 
                  letterSpacing: 0.5, 
                  lineHeight: 1, 
                  color: computedColorScheme === 'dark' ? '#fff' : '#000',
                  whiteSpace: "nowrap"
                }}>
                  Annu Projects
                </span>
              </div>
            )}
            
            {/* Collapse Toggle Button */}
            <UnstyledButton 
              onClick={onToggle} 
              style={{ 
                padding: 4, 
                display: "flex", 
                alignItems: "center", 
                justifyContent: "center",
                color: "var(--mantine-color-dimmed)" 
              }}
            >
              <IconMenu2 size={20} />
            </UnstyledButton>
          </div>

          {/* Links Section */}
          <div style={{ 
            padding: collapsed ? "0" : "0 1.5rem 0.5rem 1.5rem",
            flex: 1,
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: 4
          }}>
            {collapsed ? mainLinks : links}
          </div>

          {/* Beautiful bottom section: logo, username, role, logout with icon */}
          <div style={{ 
            marginTop: "auto", 
            padding: collapsed ? "1rem 0" : "1.2rem", 
            textAlign: "center", 
            borderTop: "1px solid #e3e8ee" 
          }}>
            {!collapsed ? (
              <>
                <div style={{ marginBottom: 10, display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
                  <MantineLogo type="mark" size={24} style={{ marginBottom: 2 }} />
                  <div style={{ fontWeight: 600, fontSize: 18 }}>{userName}</div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: '#91ADC8', marginBottom: 2 }}>{projectRole}</div>
                </div>

                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}>
                  <Button
                    variant="outline"
                    color="red"
                    size="sm"
                    onClick={handleLogout}
                    leftSection={<IconLogout size={10} style={{ marginRight: 4 }} />}
                    style={{ fontWeight: 500, letterSpacing: 0.2, padding: "8px 18px", borderRadius: 8 }}
                  >
                    Logout
                  </Button>
                  <ThemeToggle />
                </div>
              </>
            ) : (
              // Collapsed Footer
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 15 }}>
                 <Tooltip label={userName} position="right" withArrow>
                    <div style={{cursor: "default"}}>
                      <MantineLogo type="mark" size={24} />
                    </div>
                 </Tooltip>
                 <Tooltip label="Logout" position="right" withArrow>
                    <UnstyledButton onClick={handleLogout} style={{ color: "var(--mantine-color-red-6)" }}>
                      <IconLogout size={24} />
                    </UnstyledButton>
                 </Tooltip>
                 <div style={{ display: 'flex', justifyContent: 'center' }}>
                    <ThemeToggle />
                 </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
