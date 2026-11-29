/** Public site settings. Never put secrets in this file. */
export const nsxConfig = {
  leadEndpoint: '/api/lead.php',
  googleSignInUrl: '',
  ga4Id: 'G-V7GMF8EL8J',
  bookingUrl:
    'https://bookings.cloud.microsoft/bookwithme/user/3ebc677d176b45e9b8a382f5302ddc83@neurascalex.com/meetingtype/MwRiuCJBn0WPD_zZf8eibw2?anonymous&ismsaljsauthenabled&ep=mcard',
  metaPixelId: '',
  linkedinPartnerId: '',
  linkedinConversionId: '',
};

export const REDIRECTS: Record<string, string> = {
  '/pricing': '/packages/',
  '/founding-20': '/packages/',
  '/case-studies-askdeepak': '/case-study-deepak/',
  '/case-study-elleen': '/case-studies/',
  '/specialist-hub': '/case-studies/',
  '/safety': '/governance/',
  '/ai-visibility-report': '/free-preview/',
  '/get-started': '/free-preview/',
  '/onboarding': '/free-preview/',
  '/privacy': '/privacy-policy/',
  '/cookies': '/privacy-policy/',
  '/terms': '/terms-of-service/',
  '/demo': '/free-preview/',
  '/free-trial': '/free-preview/',
  '/preview': '/free-preview/',
  '/audit': '/free-preview/',
  '/platform': '/how-it-works/',
  '/who-its-for': '/',
  '/contact': '/book-a-call/',
  '/affiliate': '/',
};

export function normalizePath(pathname: string) {
  if (pathname.length > 1 && pathname.endsWith('/')) return pathname.slice(0, -1);
  return pathname;
}
