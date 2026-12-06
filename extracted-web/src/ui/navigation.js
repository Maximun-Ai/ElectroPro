function cleanRoute(route, rootRoute) {
  const tab = typeof route?.tab === 'string' && route.tab ? route.tab : rootRoute.tab;
  return { tab, sub: tab === 'mas' && typeof route?.sub === 'string' && route.sub ? route.sub : null };
}

export function createRouteHistory({
  history,
  getRoute,
  setRoute,
  render,
  rootRoute = { tab: 'plano', sub: null },
  eventTarget = globalThis,
}) {
  if (!history || typeof history.pushState !== 'function' || typeof history.replaceState !== 'function') {
    throw new TypeError('Se requiere una History API compatible.');
  }

  const root = cleanRoute(rootRoute, rootRoute);
  let initialized = false;

  const makeState = (route, depth) => ({
    electroproV06: true,
    depth,
    route: cleanRoute(route, root),
  });

  function onPopState(event) {
    const state = event.state;
    if (state?.electroproV06 && Number.isInteger(state.depth) && state.depth >= 0) {
      setRoute(cleanRoute(state.route, root));
      render();
      return;
    }
    setRoute(root);
    history.replaceState(makeState(root, 0), '');
    render();
  }

  function init() {
    if (initialized) return cleanRoute(getRoute(), root);
    initialized = true;
    const current = history.state;
    if (current?.electroproV06 && Number.isInteger(current.depth) && current.depth >= 0) {
      const route = cleanRoute(current.route, root);
      setRoute(route);
      return route;
    }
    const route = cleanRoute(getRoute(), root);
    history.replaceState(makeState(route, 0), '');
    return route;
  }

  function navigate(route) {
    if (!initialized) init();
    const next = cleanRoute(route, root);
    const current = cleanRoute(getRoute(), root);
    if (current.tab === next.tab && current.sub === next.sub) return false;
    const depth = history.state?.electroproV06 ? Math.max(0, history.state.depth || 0) + 1 : 1;
    history.pushState(makeState(next, depth), '');
    setRoute(next);
    render();
    return true;
  }

  function back() {
    if (!initialized) init();
    const state = history.state;
    if (!state?.electroproV06 || !Number.isInteger(state.depth) || state.depth <= 0) return false;
    history.back();
    return true;
  }

  if (eventTarget?.addEventListener) eventTarget.addEventListener('popstate', onPopState);

  return { init, navigate, back, onPopState };
}
