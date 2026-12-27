export interface SettingsState {
  /** Size of the hand names on the deck's charts, in pixels. 0 hides them. */
  gridFontSize: number;
  cardSize: number;
}

export const DEFAULT_SETTINGS: SettingsState = {
  gridFontSize: 0,
  cardSize: 400,
};

export const SETTINGS_COOKIE_NAME = 'rangedeck-settings';

export function parseSettingsCookie(cookieValue: string | undefined): SettingsState {
  if (!cookieValue) return DEFAULT_SETTINGS;
  try {
    const parsed = JSON.parse(decodeURIComponent(cookieValue));
    return { 
      gridFontSize: parsed.state?.gridFontSize ?? DEFAULT_SETTINGS.gridFontSize,
      cardSize: parsed.state?.cardSize ?? DEFAULT_SETTINGS.cardSize,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** The deck's CSS reads the settings from <html>. The server writes the same two from the cookie. */
export function settingsAttributes({ gridFontSize, cardSize }: SettingsState) {
  return { chartSize: String(cardSize), nameSize: `${gridFontSize}px` };
}

export function applySettings(settings: SettingsState) {
  const { chartSize, nameSize } = settingsAttributes(settings);
  document.documentElement.dataset.chartSize = chartSize;
  document.documentElement.style.setProperty('--name-size', nameSize);
}
