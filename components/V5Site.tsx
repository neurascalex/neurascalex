import { useEffect, useRef } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { v5Pages } from '../content/pages.generated';
import { REDIRECTS, normalizePath } from '../lib/nsxConfig';
import { bindSite } from '../lib/nsxSite';
import { useSEO } from './SEO';

const SITE = 'https://www.neurascalex.com';
const OG_IMAGE = `${SITE}/assets/og-home.jpg`;

function resolvePage(pathname: string) {
  const candidates = [pathname];
  if (pathname !== '/' && pathname.endsWith('/')) candidates.push(pathname.slice(0, -1));
  if (!pathname.endsWith('/')) candidates.push(`${pathname}/`);
  return candidates.find((candidate) => v5Pages[candidate]) || null;
}

const V5Site = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const rootRef = useRef<HTMLDivElement>(null);
  const redirect = REDIRECTS[normalizePath(location.pathname)];
  const pageKey = resolvePage(location.pathname);
  const page = pageKey ? v5Pages[pageKey] : v5Pages['/404/'];
  const canonicalPath = pageKey || '/404/';

  useSEO({
    title: page.title,
    description: page.description,
    canonical: `${SITE}${canonicalPath === '/' ? '/' : canonicalPath}`,
    robots: pageKey ? page.robots : 'noindex,follow',
    ogTitle: page.title,
    ogDescription: page.description,
    ogImage: OG_IMAGE,
  });

  useEffect(() => {
    const root = rootRef.current;
    if (!root || redirect) return;
    return bindSite(root, (href) => navigate(href));
  }, [pageKey, location.pathname, location.search, location.hash, navigate, redirect]);

  if (redirect) {
    return <Navigate to={`${redirect}${location.search}${location.hash}`} replace />;
  }

  return <div ref={rootRef} dangerouslySetInnerHTML={{ __html: page.html }} />;
};

export default V5Site;
