import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import type { V5Page } from '../content/pages.generated';
import { REDIRECTS, normalizePath } from '../lib/nsxConfig';
import { bindSite } from '../lib/nsxSite';
import { useSEO } from './SEO';
import TrialForm from './TrialForm';

const SITE = 'https://www.neurascalex.com';
const OG_IMAGE = `${SITE}/assets/og-home.jpg`;

function resolvePage(pathname: string, pages: Record<string, V5Page>) {
  const candidates = [pathname];
  if (pathname !== '/' && pathname.endsWith('/')) candidates.push(pathname.slice(0, -1));
  if (!pathname.endsWith('/')) candidates.push(`${pathname}/`);
  return candidates.find((candidate) => pages[candidate]) || null;
}

const V5Site = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const rootRef = useRef<HTMLDivElement>(null);
  const redirect = REDIRECTS[normalizePath(location.pathname)];
  const [pageKey, setPageKey] = useState<string | null>(null);
  const [page, setPage] = useState<V5Page | null>(null);
  const [trialSlot, setTrialSlot] = useState<HTMLElement | null>(null);
  const canonicalPath = pageKey || '/404/';

  useEffect(() => {
    if (redirect) return;
    let cancelled = false;
    import('../content/pages.generated').then(({ v5Pages }) => {
      if (cancelled) return;
      const key = resolvePage(location.pathname, v5Pages);
      setPageKey(key);
      setPage(key ? v5Pages[key] : v5Pages['/404/']);
    });
    return () => {
      cancelled = true;
    };
  }, [location.pathname, redirect]);

  useSEO({
    title: page?.title || 'NeuraScaleX',
    description: page?.description || '',
    canonical: `${SITE}${canonicalPath === '/' ? '/' : canonicalPath}`,
    robots: page ? (pageKey ? page.robots : 'noindex,follow') : 'noindex,follow',
    ogTitle: page?.title,
    ogDescription: page?.description,
    ogImage: OG_IMAGE,
  });

  // Keep the object identity stable: React 19 rewrites innerHTML whenever it changes, which would wipe the mounted React components below.
  const html = useMemo(() => (page ? { __html: page.html } : undefined), [page]);

  // React components embedded in the static page HTML mount into `[data-react-slot]` placeholders.
  useLayoutEffect(() => {
    setTrialSlot(page ? rootRef.current?.querySelector<HTMLElement>('[data-react-slot="trial-form"]') ?? null : null);
  }, [page]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !page || redirect) return;
    return bindSite(root, (href) => navigate(href));
  }, [page, location.pathname, location.search, location.hash, navigate, redirect]);

  if (redirect) {
    return <Navigate to={`${redirect}${location.search}${location.hash}`} replace />;
  }

  if (!page) return null;

  return (
    <>
      <div ref={rootRef} dangerouslySetInnerHTML={html} />
      {trialSlot && createPortal(<TrialForm />, trialSlot)}
    </>
  );
};

export default V5Site;
