import { nsxConfig } from './nsxConfig';

type Gtag = (...args: unknown[]) => void;

const PROD_HOSTS = ['www.neurascalex.com', 'neurascalex.com'];
const CONSENT_COOKIE = 'nsx_consent';
const CONSENT_DAYS = 180;
const ATTR_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid', 'li_fat_id'];

let gaLoaded = false;
let adsLoaded = false;
let consentStarted = false;
let banner: HTMLElement | null = null;

function track(name: string, params: Record<string, string> = {}) {
  const gtag = (window as Window & { gtag?: Gtag }).gtag;
  if (gaLoaded && typeof gtag === 'function') gtag('event', name, params);
}

/** Send a GA4 event (only after analytics consent). `onDone` always runs, even without consent or if GA is slow. */
export function trackEvent(name: string, params: Record<string, string> = {}, onDone?: () => void) {
  const gtag = (window as Window & { gtag?: Gtag }).gtag;
  if (!onDone) {
    track(name, params);
    return;
  }
  let done = false;
  const finish = () => {
    if (!done) {
      done = true;
      onDone();
    }
  };
  if (gaLoaded && typeof gtag === 'function') {
    gtag('event', name, { ...params, event_callback: finish });
    setTimeout(finish, 900);
  } else finish();
}

export function httpsUrl(value: string) {
  if (!value) return null;
  try {
    const url = new URL(value, location.origin);
    return url.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(url.hostname) ? url.href : null;
  } catch {
    return null;
  }
}

function loadGA() {
  if (gaLoaded || !nsxConfig.ga4Id || !PROD_HOSTS.includes(location.hostname)) return;
  const w = window as Window & { dataLayer?: unknown[]; gtag?: Gtag };
  w.dataLayer = w.dataLayer || [];
  w.gtag = function gtag() {
    w.dataLayer?.push(arguments);
  };
  w.gtag('js', new Date());
  w.gtag('config', nsxConfig.ga4Id, { anonymize_ip: true });
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(nsxConfig.ga4Id)}`;
  document.head.append(script);
  gaLoaded = true;
}

function onThankYou() {
  return !!document.querySelector('[data-conversion="lead"]');
}

interface MetaPixel {
  (...args: unknown[]): void;
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[][];
  push: MetaPixel;
  loaded: boolean;
  version: string;
}

interface LinkedInTag {
  (action: string, payload: unknown): void;
  q: unknown[][];
}

function loadAds() {
  if (adsLoaded || !PROD_HOSTS.includes(location.hostname)) return;
  adsLoaded = true;
  const w = window as Window & {
    fbq?: MetaPixel;
    _fbq?: MetaPixel;
    _linkedin_partner_id?: string;
    _linkedin_data_partner_ids?: string[];
    lintrk?: LinkedInTag;
  };
  if (/^\d{6,20}$/.test(nsxConfig.metaPixelId)) {
    const queue: unknown[][] = [];
    const fbq: MetaPixel = (...args: unknown[]) => {
      if (fbq.callMethod) fbq.callMethod(...args);
      else queue.push(args);
    };
    fbq.queue = queue;
    fbq.loaded = true;
    fbq.version = '2.0';
    fbq.push = fbq;
    if (!w._fbq) w._fbq = fbq;
    w.fbq = fbq;
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.append(script);
    w.fbq('init', nsxConfig.metaPixelId);
    w.fbq('track', 'PageView');
    if (onThankYou()) w.fbq('track', 'Lead');
  }
  if (/^\d{3,20}$/.test(nsxConfig.linkedinPartnerId)) {
    w._linkedin_partner_id = nsxConfig.linkedinPartnerId;
    w._linkedin_data_partner_ids = w._linkedin_data_partner_ids || [];
    w._linkedin_data_partner_ids.push(nsxConfig.linkedinPartnerId);
    if (!w.lintrk) {
      const queue: unknown[][] = [];
      const lintrk: LinkedInTag = (action, payload) => {
        queue.push([action, payload]);
      };
      lintrk.q = queue;
      w.lintrk = lintrk;
    }
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://snap.licdn.com/li.lms-analytics/insight.min.js';
    document.head.append(script);
    if (onThankYou() && /^\d{3,20}$/.test(nsxConfig.linkedinConversionId) && w.lintrk) {
      w.lintrk('track', { conversion_id: Number(nsxConfig.linkedinConversionId) });
    }
  }
}

function clearNamedCookies(pattern: RegExp) {
  const host = location.hostname.replace(/^www\./, '');
  document.cookie
    .split(';')
    .map((cookie) => cookie.split('=')[0].trim())
    .filter((name) => pattern.test(name))
    .forEach((name) => {
      [location.hostname, `.${host}`, host].forEach((domain) => {
        document.cookie = `${name}=; Max-Age=0; path=/; domain=${domain}`;
      });
      document.cookie = `${name}=; Max-Age=0; path=/`;
    });
}

function readConsent() {
  const match = document.cookie.match(new RegExp(`(?:^|; )${CONSENT_COOKIE}=([^;]*)`));
  let raw = match ? decodeURIComponent(match[1]) : null;
  if (!raw) {
    try {
      raw = localStorage.getItem(CONSENT_COOKIE);
    } catch {
      raw = null;
    }
  }
  if (!raw) return null;
  try {
    const consent = JSON.parse(raw) as { v?: number; t?: number; analytics?: boolean; ads?: boolean };
    return consent.v === 2 && Date.now() - (consent.t || 0) < CONSENT_DAYS * 86400000 ? consent : null;
  } catch {
    return null;
  }
}

function writeConsent(analytics: boolean, ads: boolean) {
  const json = JSON.stringify({ analytics: !!analytics, ads: !!ads, v: 2, t: Date.now() });
  try {
    localStorage.setItem(CONSENT_COOKIE, json);
  } catch {
    /* storage can be blocked */
  }
  document.cookie = `${CONSENT_COOKIE}=${encodeURIComponent(json)}; Max-Age=${CONSENT_DAYS * 86400}; path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
}

function currentAttr() {
  const params = new URLSearchParams(location.search);
  const attr: Record<string, string> = {};
  ATTR_KEYS.forEach((key) => {
    const value = params.get(key);
    if (value) attr[key] = value.slice(0, 150);
  });
  return attr;
}

function rememberAttribution() {
  try {
    if (!sessionStorage.getItem('nsx_attr')) {
      sessionStorage.setItem(
        'nsx_attr',
        JSON.stringify({ ...currentAttr(), landing_page: location.pathname, first_referrer: document.referrer.slice(0, 300) }),
      );
    }
  } catch {
    /* ignore */
  }
}

function hideBanner() {
  if (banner) banner.hidden = true;
}

function applyConsent(analytics: boolean, ads: boolean) {
  const before = readConsent();
  writeConsent(analytics, ads);
  if (analytics) {
    loadGA();
    rememberAttribution();
  } else {
    clearNamedCookies(/^_ga/);
    try {
      sessionStorage.removeItem('nsx_attr');
    } catch {
      /* ignore */
    }
  }
  if (ads) loadAds();
  else clearNamedCookies(/^(_fbp|_fbc|li_fat_id|_gcl)/);
  hideBanner();
  if (before && ((before.analytics && !analytics) || (before.ads && !ads)) && (gaLoaded || adsLoaded)) location.reload();
}

function buildBanner() {
  banner = document.createElement('section');
  banner.className = 'cookie';
  banner.setAttribute('role', 'dialog');
  banner.setAttribute('aria-labelledby', 'cookie-title');
  banner.setAttribute('aria-live', 'polite');
  banner.innerHTML = `
      <h2 id="cookie-title">Cookies on NeuraScaleX</h2>
      <p>We use essential cookies to make this site work. With your permission, we'd also like to set analytics cookies to understand how the site is used, and advertising cookies from LinkedIn and Meta to see whether our ads work. We won't set these unless you accept them. <a href="/privacy-policy/#cookies">How we use cookies</a></p>
      <div class="cookie-prefs" hidden>
        <div class="pref-row"><div><strong>Essential cookies</strong><p>Remember your cookie choice and keep the site secure. Always on.</p></div><span class="switch">Always on</span></div>
        <div class="pref-row"><div><strong>Analytics cookies</strong><p>Google Analytics: pages visited and buttons used. No form details are sent.</p></div><label class="switch"><input type="checkbox" id="pref-analytics"> Allow</label></div>
        <div class="pref-row"><div><strong>Advertising cookies</strong><p>LinkedIn and Meta: whether our ads led to a visit or a request, and showing our ads to past visitors. No form details are sent.</p></div><label class="switch"><input type="checkbox" id="pref-ads"> Allow</label></div>
      </div>
      <div class="actions">
        <button type="button" class="btn equal" data-consent="accept">Accept all cookies</button>
        <button type="button" class="btn equal" data-consent="reject">Reject all cookies</button>
        <button type="button" class="btn secondary" data-consent="save" hidden>Save my preferences</button>
        <button type="button" class="linklike" data-consent="manage">Manage preferences</button>
      </div>`;
  document.body.append(banner);
  banner.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest<HTMLElement>('[data-consent]');
    if (!button || !banner) return;
    const choice = button.dataset.consent;
    if (choice === 'accept') applyConsent(true, true);
    else if (choice === 'reject') applyConsent(false, false);
    else if (choice === 'save') {
      applyConsent(
        (banner.querySelector('#pref-analytics') as HTMLInputElement).checked,
        (banner.querySelector('#pref-ads') as HTMLInputElement).checked,
      );
    } else if (choice === 'manage') {
      const prefs = banner.querySelector<HTMLElement>('.cookie-prefs');
      if (prefs) prefs.hidden = false;
      button.hidden = true;
      const save = banner.querySelector<HTMLElement>('[data-consent="save"]');
      if (save) save.hidden = false;
      const consent = readConsent();
      (banner.querySelector('#pref-analytics') as HTMLInputElement).checked = !!(consent && consent.analytics);
      (banner.querySelector('#pref-ads') as HTMLInputElement).checked = !!(consent && consent.ads);
      banner.querySelector<HTMLElement>('#pref-analytics')?.focus();
    }
  });
}

function showBanner(manage = false) {
  if (!banner) buildBanner();
  if (!banner) return;
  banner.hidden = false;
  if (manage) banner.querySelector<HTMLElement>('[data-consent="manage"]')?.click();
  else banner.querySelector<HTMLElement>('[data-consent="accept"]')?.focus({ preventScroll: true });
}

export function openCookieSettings() {
  showBanner(true);
}

export function startConsent() {
  if (consentStarted) return;
  consentStarted = true;
  const existing = readConsent();
  if (existing) {
    if (existing.analytics) {
      loadGA();
      rememberAttribution();
    }
    if (existing.ads) loadAds();
  } else {
    showBanner();
  }
}

export function bindSite(root: HTMLElement, onNavigate: (href: string) => void) {
  const ac = new AbortController();
  const { signal } = ac;
  const $ = <T extends Element>(selector: string, scope: ParentNode = root) => scope.querySelector(selector) as T | null;
  const $$ = <T extends Element>(selector: string, scope: ParentNode = root) => Array.from(scope.querySelectorAll(selector)) as T[];

  const menu = $<HTMLButtonElement>('.menu-toggle');
  const nav = $<HTMLElement>('#main-nav');
  menu?.addEventListener(
    'click',
    () => {
      const open = menu.getAttribute('aria-expanded') !== 'true';
      menu.setAttribute('aria-expanded', String(open));
      nav?.classList.toggle('open', open);
    },
    { signal },
  );
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape' && menu?.getAttribute('aria-expanded') === 'true') {
        menu.click();
        menu.focus();
      }
    },
    { signal },
  );

  $$<HTMLButtonElement>('.video-button').forEach((btn) =>
    btn.addEventListener(
      'click',
      () => {
        const id = btn.dataset.video;
        if (!id) return;
        const frame = document.createElement('iframe');
        frame.className = 'video-frame';
        frame.referrerPolicy = 'strict-origin-when-cross-origin';
        const embed = new URL(`https://www.youtube-nocookie.com/embed/${id}`);
        embed.search = 'autoplay=1&playsinline=1&rel=0';
        if (['http:', 'https:'].includes(location.protocol)) embed.searchParams.set('origin', location.origin);
        frame.src = embed.href;
        frame.title = btn.getAttribute('aria-label') || 'Video';
        frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
        frame.allowFullscreen = true;
        btn.replaceWith(frame);
        track('video_play', { video_id: id, page_path: location.pathname });
      },
      { signal },
    ),
  );

  const tabs = $$<HTMLButtonElement>('[role=tab]');
  const choose = (tab: HTMLButtonElement, focus = false) => {
    tabs.forEach((item) => {
      const on = item === tab;
      item.setAttribute('aria-selected', String(on));
      item.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(item.getAttribute('aria-controls') || '');
      if (panel) panel.hidden = !on;
    });
    if (focus) tab.focus();
    track('practice_priority_selected', { priority: tab.dataset.priority || '' });
  };
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => choose(tab), { signal });
    tab.addEventListener(
      'keydown',
      (event) => {
        let next: number | undefined;
        if (['ArrowDown', 'ArrowRight'].includes(event.key)) next = (index + 1) % tabs.length;
        else if (['ArrowUp', 'ArrowLeft'].includes(event.key)) next = (index - 1 + tabs.length) % tabs.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = tabs.length - 1;
        if (next !== undefined) {
          event.preventDefault();
          choose(tabs[next], true);
        }
      },
      { signal },
    );
  });

  root.addEventListener(
    'click',
    (event) => {
      const target = event.target as HTMLElement;
      if (target.closest('[data-cookie-settings]')) {
        event.preventDefault();
        openCookieSettings();
        return;
      }
      const link = target.closest('a');
      if (!link || !link.href) return;
      let url: URL;
      try {
        url = new URL(link.href);
      } catch {
        return;
      }
      const where = link.closest<HTMLElement>('[data-section]')?.dataset.section
        || (link.closest('header') && 'header')
        || (link.closest('footer') && 'footer')
        || 'body';
      if (link.dataset.cta) track('cta_click', { cta_id: link.dataset.cta, cta_location: where, link_url: url.pathname });
      if (/^ask[a-z]+\.neurascalex\.com$/.test(url.hostname)) track('ask_hub_outbound', { hub: url.hostname, cta_location: where });
      else if (url.href === nsxConfig.bookingUrl) track('booking_calendar_open', { cta_location: where });
      else if (url.protocol === 'mailto:') track('email_click', { cta_location: where });

      if (url.origin !== location.origin) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
      if (link.target && link.target !== '_self') return;
      if (url.pathname === location.pathname && url.search === location.search) {
        if (url.hash) return;
        event.preventDefault();
        return;
      }
      event.preventDefault();
      onNavigate(`${url.pathname}${url.search}${url.hash}`);
    },
    { signal },
  );

  const signIn = $<HTMLButtonElement>('#google-signin');
  if (signIn) {
    const url = httpsUrl(nsxConfig.googleSignInUrl);
    signIn.addEventListener(
      'click',
      () => {
        track('sign_in_start', { method: 'google' });
        if (url) location.assign(url);
        else {
          const status = $<HTMLElement>('#signin-status');
          if (status) {
            status.textContent =
              'Google sign-in is being connected to the new NeuraScaleX dashboard. Existing clients can keep using their current dashboard link, or email info@neurascalex.com and we will send it to you.';
          }
        }
      },
      { signal },
    );
  }

  const refEl = $<HTMLElement>('[data-ref]');
  if (refEl) {
    const ref = (new URLSearchParams(location.search).get('ref') || '').replace(/[^A-Z0-9-]/gi, '').slice(0, 20);
    if (ref) {
      refEl.textContent = ref;
      const line = $<HTMLElement>('[data-ref-line]');
      if (line) line.hidden = false;
    }
  }

  $$<HTMLFormElement>('form[data-lead-form]').forEach((form) => {
    const kind = form.dataset.leadForm || 'preview';
    const steps = $$<HTMLFieldSetElement>('fieldset[data-step]', form);
    const progress = $<HTMLElement>('.form-progress', form);
    const result = $<HTMLElement>('.form-result', form.parentElement || form);
    const submit = $<HTMLButtonElement>('[type=submit]', form);
    if (!progress || !result || !submit || steps.length === 0) return;
    const labels = steps.map((step) => step.dataset.label || '');
    let started = false;
    const startedAt = Date.now();
    const requestId = (crypto.randomUUID && crypto.randomUUID()) || `${Date.now()}${Math.random().toString(16).slice(2)}`;

    const setStep = (n: number, focus = true) => {
      steps.forEach((step, index) => {
        step.hidden = index !== n - 1;
        step.disabled = index !== n - 1;
      });
      progress.textContent = `Step ${n} of ${steps.length} · ${labels[n - 1]}`;
      if (focus) steps[n - 1].querySelector<HTMLElement>('input:not([type=hidden]):not([tabindex="-1"]),select,textarea')?.focus();
    };

    form.addEventListener(
      'input',
      () => {
        if (!started) {
          started = true;
          track('form_start', { form_type: kind });
        }
      },
      { signal, once: true },
    );
    $$<HTMLButtonElement>('[data-next]', form).forEach((button) =>
      button.addEventListener(
        'click',
        () => {
          const current = steps.findIndex((step) => !step.hidden);
          for (const field of $$<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input,select,textarea', steps[current])) {
            if (!field.reportValidity()) return;
          }
          setStep(current + 2);
          track('form_step', { form_type: kind, step: String(current + 2) });
        },
        { signal },
      ),
    );
    $$<HTMLButtonElement>('[data-back]', form).forEach((button) =>
      button.addEventListener(
        'click',
        () => {
          const current = steps.findIndex((step) => !step.hidden);
          setStep(current);
        },
        { signal },
      ),
    );

    const payload = (): Record<string, string | number> => {
      steps.forEach((step) => {
        step.disabled = false;
      });
      const data = Object.fromEntries(new FormData(form)) as Record<string, string>;
      steps.forEach((step) => {
        step.disabled = step.hidden;
      });
      let stored: Record<string, string> = {};
      try {
        stored = JSON.parse(sessionStorage.getItem('nsx_attr') || '{}');
      } catch {
        stored = {};
      }
      return {
        ...data,
        ...stored,
        ...currentAttr(),
        form_type: kind,
        request_id: requestId,
        elapsed_ms: Date.now() - startedAt,
        page_url: location.origin + location.pathname,
        referrer: document.referrer.slice(0, 300),
        submitted_at: new Date().toISOString(),
      };
    };

    const emailFallback = (data: Record<string, string | number>, reason: string) => {
      const subject = kind === 'growth' ? 'Growth Partner application' : 'Ask Page preview request';
      const lines = Object.entries(data)
        .filter(([key, value]) => value && !['company_website', 'elapsed_ms', 'request_id'].includes(key))
        .map(([key, value]) => `${key.replace(/_/g, ' ')}: ${value}`);
      const who = data.full_name;
      const href = `mailto:info@neurascalex.com?subject=${encodeURIComponent(`${subject} — ${who}`)}&body=${encodeURIComponent(`${subject}\n\n${lines.join('\n')}`)}`;
      result.hidden = false;
      result.className = 'form-result result';
      result.innerHTML = `<p><strong>${reason}</strong> Your details are still in the form. Send them to us by email instead and we'll reply within one working day.</p><div class="actions"><a class="btn" href="${href}">Email my request</a><button type="button" class="btn secondary" data-retry>Try again</button></div>`;
      result.querySelector<HTMLButtonElement>('[data-retry]')?.addEventListener('click', () => {
        result.hidden = true;
        form.requestSubmit();
      });
      track('lead_email_fallback', { form_type: kind });
    };

    form.addEventListener(
      'submit',
      async (event) => {
        event.preventDefault();
        steps.forEach((step) => {
          step.disabled = step.hidden;
        });
        if (!form.reportValidity()) return;
        const data = payload();
        const endpoint = httpsUrl(nsxConfig.leadEndpoint);
        if (!endpoint) {
          emailFallback(data, 'Online sending is not switched on yet.');
          return;
        }
        submit.disabled = true;
        const label = submit.textContent;
        submit.textContent = 'Sending…';
        try {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 15000);
          let response: Response;
          try {
            response = await fetch(endpoint, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'Idempotency-Key': requestId },
              body: JSON.stringify(data),
              signal: ctrl.signal,
            });
          } finally {
            clearTimeout(timer);
          }
          const json = (await response.json()) as { accepted?: boolean; requestId?: string };
          if (!response.ok || !json.accepted || !json.requestId) throw new Error('not accepted');
          if (kind === 'preview') {
            let gone = false;
            const go = () => {
              if (!gone) {
                gone = true;
                location.assign(`/thank-you/?ref=${encodeURIComponent(json.requestId || '')}`);
              }
            };
            const gtag = (window as Window & { gtag?: Gtag }).gtag;
            if (gaLoaded && typeof gtag === 'function') {
              gtag('event', 'generate_lead', {
                form_type: kind,
                lead_source: data.utm_source || 'direct',
                speciality: data.speciality || '',
                goal: data.main_goal || '',
                event_callback: go,
              });
              setTimeout(go, 900);
            } else go();
            return;
          }
          form.hidden = true;
          result.hidden = false;
          result.className = 'form-result success';
          const booking = (nsxConfig.bookingUrl || '/book-a-call/').replace(/&/g, '&amp;');
          result.innerHTML =
            kind === 'growth'
              ? `<h3>Application received. Thank you.</h3><p>We'll review your priorities and reply within one working day to arrange a conversation. Reference: ${json.requestId}</p>`
              : `<h3>Your Ask Page is being built.</h3><p>We'll confirm by email, build your private preview from your website, and send you the link within 48 hours. Reference: ${json.requestId}</p><p style="margin-top:12px"><a href="${booking}" target="_blank" rel="noopener">Book your 20-minute walkthrough now ↗</a></p>`;
          track('generate_lead', {
            form_type: kind,
            lead_source: String(data.utm_source || 'direct'),
            speciality: String(data.speciality || ''),
            goal: String(data.main_goal || data.primary_objective || ''),
          });
        } catch {
          submit.disabled = false;
          submit.textContent = label;
          emailFallback(data, 'We could not confirm your request was received.');
        }
      },
      { signal },
    );
    setStep(1, false);
  });

  return () => ac.abort();
}
