"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  getFavouriteProjects,
  setFavouriteProject,
  removeFavouriteProject,
} from "../service/PrpertyServices"; // adjust the path if your services folder is elsewhere

type Id = string | number;

type FavouritesContextType = {
  /** true if this project id is in the user's favourites */
  isFavourite: (id: Id) => boolean;
  /** adds or removes the favourite (optimistic, rolls back on error) */
  toggleFavourite: (id: Id) => Promise<void>;
  /** reload favourites from the API (call this after login) */
  refresh: () => Promise<void>;
  /** all favourite ids as strings */
  favouriteIds: string[];
};

const FavouritesContext = createContext<FavouritesContextType | null>(null);

/** Pulls a project id out of whatever shape the API returns. */
function extractId(item: any): string | null {
  const project = item?.project ?? item; // supports { project: {...} } wrappers
  const id =
    project?.id ??
    project?._id ??
    project?.projectId ??
    project?.project_id ??
    project?.uuid ??
    project?.slug ??
    item?.projectId;
  return id === undefined || id === null || id === "" ? null : String(id);
}

/** Pulls the array of projects out of the API response. Adjust if needed. */
function extractList(res: any): any[] {
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.data)) return res.data;
  if (Array.isArray(res?.data?.projects)) return res.data.projects;
  if (Array.isArray(res?.projects)) return res.projects;
  return [];
}

export function FavouritesProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<Set<string>>(new Set());

  const refresh = useCallback(async () => {
    // No token = not logged in, so skip the request instead of causing a 401
    if (typeof window === "undefined" || !window.localStorage.getItem("token")) {
      setIds(new Set());
      return;
    }

    try {
      const res = await getFavouriteProjects(1, 100);
      const list = extractList(res)
        .map(extractId)
        .filter((id): id is string => id !== null);
      setIds(new Set(list));
    } catch (error) {
      console.log("Failed to load favourites", error);
    }
  }, []);

  // Keep the saved list in sync when authentication changes in this tab or another.
  useEffect(() => {
    refresh();

    window.addEventListener("auth-state-change", refresh);
    window.addEventListener("storage", refresh);

    return () => {
      window.removeEventListener("auth-state-change", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [refresh]);

  const isFavourite = useCallback((id: Id) => ids.has(String(id)), [ids]);

  const toggleFavourite = useCallback(
    async (id: Id) => {
      // Not logged in: stop before the optimistic update so the UI can explain why
      if (typeof window !== "undefined" && !window.localStorage.getItem("token")) {
        throw new Error("NOT_LOGGED_IN");
      }

      const key = String(id);
      const wasFavourite = ids.has(key);

      // Optimistic update
      setIds((prev) => {
        const next = new Set(prev);
        if (wasFavourite) next.delete(key);
        else next.add(key);
        return next;
      });

      try {
        if (wasFavourite) {
          await removeFavouriteProject(id);
        } else {
          await setFavouriteProject(id);
        }
      } catch (error) {
        // Roll back if the API fails
        setIds((prev) => {
          const next = new Set(prev);
          if (wasFavourite) next.add(key);
          else next.delete(key);
          return next;
        });
        throw error;
      }
    },
    [ids]
  );

  const value = useMemo<FavouritesContextType>(
    () => ({
      isFavourite,
      toggleFavourite,
      refresh,
      favouriteIds: Array.from(ids),
    }),
    [isFavourite, toggleFavourite, refresh, ids]
  );

  return (
    <FavouritesContext.Provider value={value}>
      {children}
    </FavouritesContext.Provider>
  );
}

export function useFavourites() {
  const ctx = useContext(FavouritesContext);
  if (!ctx) {
    throw new Error("useFavourites must be used inside <FavouritesProvider>");
  }
  return ctx;
}

// Default export too, so both import styles work:
//   import FavouritesProvider from "./context/FavouritesContext"
//   import { FavouritesProvider } from "./context/FavouritesContext"
export default FavouritesProvider;