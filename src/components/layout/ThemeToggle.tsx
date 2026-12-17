import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme';
import { Button } from '../ui/Button';
import { Tooltip } from '../ui/Tooltip';

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const isDark = theme === 'dark';

  return (
    <Tooltip content={isDark ? 'Светлая тема' : 'Тёмная тема'}>
      <Button
        variant="secondary"
        size="icon"
        onClick={toggle}
        aria-label={isDark ? 'Включить светлую тему' : 'Включить тёмную тему'}
      >
        {isDark ? <Sun size={17} /> : <Moon size={17} />}
      </Button>
    </Tooltip>
  );
}
