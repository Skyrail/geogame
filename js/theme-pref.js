// The theme choice: 'auto' (follow the device), 'light' or 'dark'. Pure, no DOM or storage (js/theme.js applies it).

export const THEME_CHOICES = ['auto', 'light', 'dark'];
export const DEFAULT_THEME = 'auto';

// Anything → a valid choice; unknown values are 'auto'.
export const normaliseTheme = (v) => (THEME_CHOICES.includes(v) ? v : DEFAULT_THEME);

// The theme actually shown: 'light' or 'dark'.
export const resolveTheme = (choice, prefersDark) => {
  const c = normaliseTheme(choice);
  return c === 'auto' ? (prefersDark ? 'dark' : 'light') : c;
};

// What the toggle button switches to: the other of light and dark (an explicit choice).
export const toggledTheme = (shown) => (shown === 'dark' ? 'light' : 'dark');
