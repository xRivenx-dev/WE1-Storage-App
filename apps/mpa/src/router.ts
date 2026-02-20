export const routes = {
  main: "/index.html",
  adminDashboard: "/html/admin/index.html",
  auditDashboard: "/html/audit/index.html",
  authLogin: "/html/auth/login.html",
  authLogout: "/html/auth/logout.html",
  authOauthCallback: "/html/auth/oauth-callback.html",
  authRegister: "/html/auth/register.html",
  itemsDashboard: "/html/items/index.html",
  locationsDashboard: "/html/locations/index.html",
  lowstockDashboard: "/html/lowstock/index.html",
  settingsDashboard: "/html/settings/index.html",
  shoppingDashboard: "/html/shopping/index.html",
};

export type Routes = keyof typeof routes;

export function redirect(to: Routes | (string & {}), delayInMs = 0) {
  const target = to in routes ? routes[to as Routes] : to;

  const performRedirect = () => {
    window.location.assign(target);
  };

  if (delayInMs > 0) {
    setTimeout(performRedirect, delayInMs);
  } else {
    performRedirect();
  }
}
