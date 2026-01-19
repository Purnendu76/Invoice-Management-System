import { ActionIcon, useMantineColorScheme, useComputedColorScheme, Group } from '@mantine/core';
import { IconSun, IconMoon } from '@tabler/icons-react';

export default function ThemeToggle() {
  const { setColorScheme } = useMantineColorScheme();
  const computedColorScheme = useComputedColorScheme('light', { getInitialValueInEffect: true });

  const toggleColorScheme = () => {
    setColorScheme(computedColorScheme === 'light' ? 'dark' : 'light');
  };

  return (
    <Group justify="center">
      <ActionIcon
        onClick={toggleColorScheme}
        variant="default"
        size="lg"
        aria-label="Toggle color scheme"
      >
        <IconSun size={18} style={{ display: computedColorScheme === 'dark' ? 'none' : 'block' }} />
        <IconMoon size={18} style={{ display: computedColorScheme === 'light' ? 'none' : 'block' }} />
      </ActionIcon>
    </Group>
  );
}
