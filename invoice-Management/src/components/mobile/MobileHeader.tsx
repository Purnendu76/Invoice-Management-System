import React from 'react';
import { Group, Image, Text, Button, Paper, useComputedColorScheme } from '@mantine/core';
import { IconLogout } from '@tabler/icons-react';
import { MantineLogo } from '@mantinex/mantine-logo';
import ThemeToggle from '../ThemeToggle'; // Adjust path as needed

interface MobileHeaderProps {
  onLogout: () => void;
  logoSrc?: string;
  companyName?: string;
}

export function MobileHeader({ onLogout, logoSrc, companyName }: MobileHeaderProps) {
  const computedColorScheme = useComputedColorScheme('light');

  return (
    <Paper 
      shadow="xs" 
      p="xs" 
      pos="fixed" 
      top={0} 
      left={0} 
      right={0} 
      h={60} 
      style={{ zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
    >
      <Group gap="xs">
        {logoSrc ? (
            <Image
            src={logoSrc}
            alt="Logo"
            height={24}
            width={24}
            fit="contain"
            style={{width: 24}}
            />
        ) : (
             <MantineLogo type="mark" size={24} />
        )}
       
        <Text fw={700} size="sm" style={{ lineHeight: 1 }}>
          {companyName || "Annu Projects"}
        </Text>
      </Group>

      <Group gap="xs">
        <ThemeToggle />
        <Button 
          variant="subtle" 
          color="red" 
          size="compact-sm" 
          onClick={onLogout}
          p={4}
        >
          <IconLogout size={20} />
        </Button>
      </Group>
    </Paper>
  );
}
