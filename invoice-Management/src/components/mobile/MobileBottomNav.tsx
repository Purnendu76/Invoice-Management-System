import React from 'react';
import { Paper, Group, Stack, Text, UnstyledButton, useMantineTheme } from '@mantine/core';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  IconDeviceDesktopAnalytics,
  IconFileInvoice,
  IconGauge,
  IconUsers,
} from "@tabler/icons-react";
import { getUserRole } from "../../lib/utils/getUserRole";

export function MobileBottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const theme = useMantineTheme();
  const role = getUserRole();

  const links = [
    { icon: IconGauge, label: "Dashboard", path: "/dashboard-2" },
    ...(role === "Admin"
      ? [
          { icon: IconFileInvoice, label: "Invoices", path: "/admin-invoice" },
          { icon: IconUsers, label: "Users", path: "/users" },
          { icon: IconDeviceDesktopAnalytics, label: "Projects", path: "/projects" },
        ]
      : (role === "accountant"
        ? [  
            { icon: IconDeviceDesktopAnalytics, label: "Invoices", path: "/accountant-invoice" },
          ]
        : [  
            { icon: IconDeviceDesktopAnalytics, label: "Invoices", path: "/user-invoice" },
          ]
        )
    ),
  ];

  return (
    <Paper 
      shadow="md" 
      pos="fixed" 
      bottom={0} 
      left={0} 
      right={0} 
      h={65} 
      style={{ zIndex: 1000, borderTop: `1px solid ${theme.colors.gray[3]}` }}
    >
      <Group justify="space-around" h="100%" align="center" gap={0}>
        {links.map((link) => {
          const isActive = location.pathname === link.path;
          const Icon = link.icon;
          
          return (
            <UnstyledButton 
              key={link.path} 
              onClick={() => navigate(link.path)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '8px',
                flex: 1,
                color: isActive ? theme.colors.blue[6] : theme.colors.gray[6]
              }}
            >
              <Icon size={22} stroke={isActive ? 2 : 1.5} />
              <Text size="xs" fw={isActive ? 600 : 500} mt={2}>
                {link.label}
              </Text>
            </UnstyledButton>
          );
        })}
      </Group>
    </Paper>
  );
}
