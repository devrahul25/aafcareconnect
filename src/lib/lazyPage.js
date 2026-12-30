import { lazy } from "react";

const RELOADED = "page-reloaded-for-update";

/**
 * A page that is downloaded when it is first opened. After an update the old files are gone from the
 * server, so a tab opened before it reloads once to pick up the new ones.
 */
export const lazyPage = (load) =>
  lazy(async () => {
    try {
      const page = await load();
      sessionStorage.removeItem(RELOADED);
      return page;
    } catch (error) {
      if (sessionStorage.getItem(RELOADED)) throw error;
      sessionStorage.setItem(RELOADED, "1");
      window.location.reload();
      return new Promise(() => {});
    }
  });
