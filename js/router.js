/**
 * Router: manages client-side hash navigation and active route state.
 */

export const ROUTES = [
  'dashboard',
  'customers',
  'profile',
  'followups',
  'appointments',
  'templates',
  'reports',
];

export class Router {
  constructor(onRouteChange) {
    this.onRouteChange = onRouteChange;
    this.currentRoute = 'dashboard';
    this.routeParam = null;
  }

  init() {
    window.addEventListener('hashchange', () => this.handleHash());
    this.handleHash();
  }

  handleHash() {
    const raw = window.location.hash.replace(/^#\/?/, '');
    const [routePart, paramPart] = raw.split('/');
    const route = ROUTES.includes(routePart) ? routePart : 'dashboard';
    this.currentRoute = route;
    this.routeParam = paramPart ? decodeURIComponent(paramPart) : null;
    if (typeof this.onRouteChange === 'function') {
      this.onRouteChange(this.currentRoute, this.routeParam);
    }
  }

  navigate(route, param = null) {
    const target = param ? `#/${route}/${encodeURIComponent(param)}` : `#/${route}`;
    if (window.location.hash === target) {
      this.handleHash();
    } else {
      window.location.hash = target;
    }
  }
}
