/**
 * The splash screen of the web app on an iPhone's or iPad's home screen: iOS shows it only when a picture of exactly the
 * screen's size is there, so there is one for each (made by scripts/splash.ts; a device without one opens on a plain sheet).
 * Android makes its own from the icon and the colour in app/manifest.ts.
 */
export interface SplashScreen {
  /** The screen held upright, in points. */
  width: number;
  height: number;
  /** Pixels per point. */
  ratio: 2 | 3;
}

/** How much of the screen's short side the kappa's face takes (LaunchScreen.storyboard of apps/ios has the same 0.72). */
export const SPLASH_FACE = 0.72;

const screen = (width: number, height: number, ratio: 2 | 3): SplashScreen => ({ width, height, ratio });

export const SPLASH_SCREENS: SplashScreen[] = [
  // iPhone
  screen(375, 667, 2), // SE
  screen(414, 736, 3), // 8 Plus
  screen(375, 812, 3), // X, XS, 11 Pro, 12 mini, 13 mini
  screen(414, 896, 2), // XR, 11
  screen(414, 896, 3), // XS Max, 11 Pro Max
  screen(390, 844, 3), // 12, 13, 14, 16e
  screen(428, 926, 3), // 12 Pro Max, 13 Pro Max, 14 Plus
  screen(393, 852, 3), // 14 Pro, 15, 16
  screen(430, 932, 3), // 14 Pro Max, 15 Plus, 16 Plus
  screen(402, 874, 3), // 16 Pro, 17, 17 Pro
  screen(420, 912, 3), // Air
  screen(440, 956, 3), // 16 Pro Max, 17 Pro Max
  // iPad
  screen(744, 1133, 2), // mini
  screen(768, 1024, 2), // 9.7-inch
  screen(810, 1080, 2), // 10.2-inch
  screen(820, 1180, 2), // 10.9-inch, Air 11-inch
  screen(834, 1112, 2), // 10.5-inch
  screen(834, 1194, 2), // Pro 11-inch
  screen(834, 1210, 2), // Pro 11-inch (M4)
  screen(1024, 1366, 2), // 12.9-inch, Air 13-inch
  screen(1032, 1376, 2), // Pro 13-inch (M4)
];

export const splashFile = ({ width, height, ratio }: SplashScreen) => `/splash/${width * ratio}x${height * ratio}.jpg`;

/** For the page's metadata (appleWebApp.startupImage). */
export const splashImages = SPLASH_SCREENS.map((s) => ({
  url: splashFile(s),
  media: `(device-width: ${s.width}px) and (device-height: ${s.height}px) and (-webkit-device-pixel-ratio: ${s.ratio}) and (orientation: portrait)`,
}));
