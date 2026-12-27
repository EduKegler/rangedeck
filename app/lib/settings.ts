export interface SettingsState {
  /** Size of the hand names on the deck's charts, in pixels. 0 hides them. */
  gridFontSize: number;
  cardSize: number;
  /** The first letter of the label on each painted hand, in the editor. */
  labelInitials: boolean;
}

export const DEFAULT_SETTINGS: SettingsState = {
  gridFontSize: 0,
  cardSize: 400,
  labelInitials: false,
};

export const SETTINGS_COOKIE_NAME = 'rangedeck-settings';

export function parseSettingsCookie(cookieValue: string | undefined): SettingsState {
  if (!cookieValue) return DEFAULT_SETTINGS;
  try {
    const parsed = JSON.parse(decodeURIComponent(cookieValue));
    return { 
      gridFontSize: parsed.state?.gridFontSize ?? DEFAULT_SETTINGS.gridFontSize,
      cardSize: parsed.state?.cardSize ?? DEFAULT_SETTINGS.cardSize,
      labelInitials: parsed.state?.labelInitials ?? DEFAULT_SETTINGS.labelInitials,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** The deck's CSS reads the settings from <html>. The server writes the same two from the cookie. */
export function settingsAttributes({ gridFontSize, cardSize }: Omit<SettingsState, 'labelInitials'>) {
  return { chartSize: String(cardSize), nameSize: `${gridFontSize}px` };
}

export function applySettings(settings: Parameters<typeof settingsAttributes>[0]) {
  const { chartSize, nameSize } = settingsAttributes(settings);
  document.documentElement.dataset.chartSize = chartSize;
  document.documentElement.style.setProperty('--name-size', nameSize);
}
