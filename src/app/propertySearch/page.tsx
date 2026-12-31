"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { AdvancedSearch, type AdvancedSearchPayload } from "../service/PrpertyServices";
import PropertyCard from "../Cards/PropertyCard";
import PropertiesLoading from "../components/PropertiesLoading";
import "./page.css";
type Props = {
  onSearch: (payload: AdvancedSearchPayload) => void | Promise<void>;
  location?: { name: string; latitude: number; longitude: number };
  onLocationClick?: () => Promise<Props["location"] | undefined>;
  onLocationChange: (location?: Props["location"]) => void;
};
type Prediction = {
  placeId: string;
  text: string;
  latitude: number;
  longitude: number;
};
type PhotonFeature = {
  properties?: {
    name?: string;
    street?: string;
    city?: string;
    district?: string;
    state?: string;
    country?: string;
    osm_id?: string | number;
    osm_type?: string;
  };
  geometry?: { coordinates?: number[] };
};
type PhotonResponse = {
  features?: PhotonFeature[];
};

function parsePhotonResults(data: unknown): Prediction[] {
  if (
    typeof data !== "object" ||
    data === null ||
    !("features" in data) ||
    !Array.isArray(data.features)
  ) {
    throw new Error("Location search returned an invalid response");
  }

  return (data as PhotonResponse).features!.flatMap((feature) => {
    const coordinates = feature.geometry?.coordinates;
    const [longitude, latitude] = coordinates ?? [];
    if (
      typeof longitude !== "number" ||
      !Number.isFinite(longitude) ||
      typeof latitude !== "number" ||
      !Number.isFinite(latitude)
    ) {
      return [];
    }

    const properties = feature.properties ?? {};
    const parts = [
      properties.name,
      properties.street,
      properties.city,
      properties.district,
      properties.state,
      properties.country,
    ].filter((part): part is string => typeof part === "string" && !!part.trim());
    const text = parts.filter(
      (part, index) => parts.findIndex((other) => other.toLowerCase() === part.toLowerCase()) === index
    ).join(", ");
    if (!text) return [];

    return [{
      placeId: `${properties.osm_type ?? "place"}-${properties.osm_id ?? `${longitude},${latitude}`}`,
      text,
      latitude,
      longitude,
    }];
  });
}
const PROJECT_TYPES = ["Apartment", "Villa", "Bungalow", "Penthouse", "Duplex"];
// Slider stops in rupees. The two end stops mean "no limit"
const BUDGETS = [2500000, 5000000, 10000000, 20000000, 30000000, 40000000, 50000000, 100000000];
const LAST = BUDGETS.length - 1;
const money = (v: number) => (v >= 1e7 ? `${v / 1e7}Cr` : `${v / 1e5}L`);
const budgetIndex = (value: string | undefined, fallback: number) => {
  if (!value) return fallback;
  const index = BUDGETS.indexOf(Number(value));
  return index >= 0 ? index : fallback;
};
const SELECTS = [
  { key: "segment", label: "Segment", options: ["Luxury","Ultra-Luxury","Mid-range","Affordable"] },
  { key: "status", label: "Project status", options: ["Ready to move in","Ready for possession","Under construction","Upcoming"] },
  { key: "developerCategory", label: "Developer category", options: ["Residential Real Estate","Commercial Real Estate","Precast & Modular Construction","Green & Sustainable Development","Luxury & High-End Developers","Build-to-Suit & Turnkey Developers","A+"] },
  { key: "constructionType", label: "Construction type", options: ["RCC (Reinforced Cement Concrete)","Steel Frame Construction","Precast Concrete Construction","Brick Masonry Construction","Wooden Construction","Glass & Aluminum Structures","RCC Road"] },
] as const;
function SearchBar({ onSearch, location, onLocationClick, onLocationChange }: Props) {
  // null means the input shows the selected location's name
  const [typed, setTyped] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<Prediction[]>([]);
  const [locationError, setLocationError] = useState("");
  const timer = useRef<number | undefined>(undefined);
  const requestId = useRef(0);
  const [applied, setApplied] = useState<Record<string, string>>({});
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [showBudget, setShowBudget] = useState(false);
  const sheet = useRef<HTMLDialogElement>(null);

  const set = (key: string, value: string) => setDraft((d) => ({ ...d, [key]: value }));
  const close = () => sheet.current?.close();

  const low = budgetIndex(draft.minPrice, 0);
  const high = budgetIndex(draft.maxPrice, LAST);
  const setBudget = (min: number, max: number) => {
    set("minPrice", min > 0 ? String(BUDGETS[min]) : "");
    set("maxPrice", max < LAST ? String(BUDGETS[max]) : "");
  };

  const search = (filters: Record<string, string>, place = location) => {
    const { minPrice, maxPrice, ...rest } = filters;
    const payload: AdvancedSearchPayload = Object.fromEntries(
      Object.entries(rest).filter(([, v]) => v)
    );
    if (minPrice) payload.minPrice = Number(minPrice);
    if (maxPrice) payload.maxPrice = Number(maxPrice);
    if (place) {
      payload.latitude = place.latitude;
      payload.longitude = place.longitude;
      payload.radius = 50000;
    }
    onSearch(payload);
  };

  const stopSuggesting = () => {
    window.clearTimeout(timer.current);
    requestId.current += 1;
    setSuggestions([]);
  };

  const fetchSuggestions = async (input: string) => {
    const response = await fetch(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(input)}&limit=5&lang=en`
    );
    if (!response.ok) {
      throw new Error(`Location search failed (${response.status})`);
    }
    const result: unknown = await response.json();
    return parsePhotonResults(result);
  };

  const type = (value: string) => {
    setTyped(value);
    setLocationError("");
    stopSuggesting();
    if (!value.trim()) {
      // Clearing the box removes the location and keeps the applied filters
      if (location) {
        onLocationChange(undefined);
        search(applied, undefined);
      }
      return;
    }
    const id = requestId.current;
    timer.current = window.setTimeout(async () => {
      try {
        const list = await fetchSuggestions(value.trim());
        if (id === requestId.current) setSuggestions(list);
      } catch (err) {
        console.error("Location search error:", err);
        if (id === requestId.current) setLocationError("Unable to search locations.");
      }
    }, 300);
  };

  const choose = (prediction: Prediction) => {
    stopSuggesting();
    const next = {
      name: prediction.text,
      latitude: prediction.latitude,
      longitude: prediction.longitude,
    };
    onLocationChange(next);
    setTyped(null);
    setLocationError("");
    search(applied, next);
  };

  const submit = async () => {
    // Nothing new typed: search the current location again
    if (typed === null || !typed.trim()) return search(applied);
    if (suggestions[0]) return choose(suggestions[0]);
    stopSuggesting();
    const id = requestId.current;
    try {
      const [first] = await fetchSuggestions(typed.trim());
      if (id !== requestId.current) return;
      if (first) choose(first);
      else setLocationError("No matching location found.");
    } catch (err) {
      console.error("Location search error:", err);
      setLocationError("Unable to search locations.");
    }
  };

  const selectCurrentLocation = async () => {
    stopSuggesting();
    setLocationError("");
    try {
      const next = await onLocationClick?.();
      if (next) {
        onLocationChange(next);
        setTyped(null);
        search(applied, next);
      }
    } catch (err) {
      console.error("Location error:", err);
      setLocationError("Unable to get your current location.");
    }
  };

  return (
    <>
      <div className="sb-search"
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && stopSuggesting()}
        onKeyDown={(e) => e.key === "Escape" && stopSuggesting()}>
      <div className="sb-bar">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8" /><path d="m17 17 4 4" /></svg>
        <input
          type="search"
          value={typed ?? location?.name ?? ""}
          placeholder="Search location"
          aria-label="Search location"
          autoComplete="off"
          onChange={(e) => type(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && void submit()}
        />
        <button type="button" className="sb-filter" aria-label="Filters"
          onClick={() => { setDraft(applied); sheet.current?.showModal(); }}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 7h2M13 7h8M3 17h8M19 17h2" /><circle cx="9" cy="7" r="3.5" /><circle cx="15" cy="17" r="3.5" />
          </svg>
        </button>
      </div>
        {suggestions.length > 0 && (
          <ul className="sb-suggestions" onMouseDown={(e) => e.preventDefault()}>
            {suggestions.map((p) => (
              <li key={p.placeId}>
                <button type="button" onClick={() => choose(p)}>📍 {p.text}</button>
              </li>
            ))}
            <li className="sb-attribution">
              <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
                © OpenStreetMap contributors
              </a>
            </li>
          </ul>
        )}
      </div>
      {locationError && <p className="property-search-status property-search-error" role="alert">{locationError}</p>}

      <dialog ref={sheet} className="sb-sheet" aria-label="Apply filters">
        <header>
          <b>APPLY FILTERS</b>
          <button type="button" className="sb-close" onClick={close} aria-label="Close">✕</button>
        </header>

        <div className="sb-body">
          <span className="sb-label">Location</span>
          <button type="button" className="sb-field" onClick={() => void selectCurrentLocation()}>
            <span>📍 {location?.name ?? "Select location"}</span><span>›</span>
          </button>

          <span className="sb-label">Budget</span>
          {showBudget ? (
            <div className="sb-budget">
              <div className="sb-range">
                <div className="sb-track">
                  <i style={{ left: `${(low / LAST) * 100}%`, right: `${100 - (high / LAST) * 100}%` }} />
                </div>
                <input type="range" min={0} max={LAST} value={low} aria-label="Minimum budget"
                  aria-valuetext={money(BUDGETS[low])}
                  onChange={(e) => setBudget(Math.min(Number(e.target.value), high - 1), high)} />
                <input type="range" min={0} max={LAST} value={high} aria-label="Maximum budget"
                  aria-valuetext={money(BUDGETS[high])}
                  onChange={(e) => setBudget(low, Math.max(Number(e.target.value), low + 1))} />
              </div>
              <div className="sb-budget-row">
                <span>{money(BUDGETS[low])} - {high === LAST ? "No limit" : money(BUDGETS[high])}</span>
                <button type="button" aria-label="Done" onClick={() => setShowBudget(false)}>✓</button>
              </div>
            </div>
          ) : (
            <button type="button" className="sb-field" onClick={() => setShowBudget(true)}>
              <span>₹ {draft.minPrice || draft.maxPrice
                ? `${money(BUDGETS[low])} - ${high === LAST ? "No limit" : money(BUDGETS[high])}` : "Any"}</span><span>›</span>
            </button>
          )}

          <span className="sb-label">Project type</span>
          <div className="sb-chips">
            {["", ...PROJECT_TYPES].map((type) => (
              <button type="button" key={type} aria-pressed={(draft.projectType ?? "") === type}
                onClick={() => set("projectType", type)}>
                {type || "Any"}
              </button>
            ))}
          </div>

          <div className="sb-grid">
          {SELECTS.map(({ key, label, options }) => (
            <label key={key} className="sb-half">
              <span className="sb-label">{label}</span>
              <select className="sb-field" value={draft[key] ?? ""} onChange={(e) => set(key, e.target.value)}>
                <option value="">Any</option>
                {options.map((o) => <option key={o}>{o}</option>)}
              </select>
            </label>
          ))}
          </div>
        </div>

        <footer>
          <button type="button" onClick={close}>Cancel</button>
          <button type="button" className="sb-apply"
            onClick={() => { setApplied(draft); search(draft); close(); }}>
            Apply
          </button>
        </footer>
      </dialog>
    </>
  );
}

type SearchProject = {
  id?: string | number;
  _id?: string | number;
  [key: string]: unknown;
};

export default function PropertySearchPage() {
  const [projects, setProjects] = useState<SearchProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const searchRequestId = useRef(0);
  const [location, setLocation] = useState<
    { name: string; latitude: number; longitude: number } | undefined
  >();
  const [locating, setLocating] = useState(false);

  const runSearch = useCallback(async (payload: AdvancedSearchPayload) => {
    const requestId = ++searchRequestId.current;
    try {
      setLoading(true);
      setError("");
      const response = await AdvancedSearch(payload);
      if (requestId !== searchRequestId.current) return;
      const data = [
        response?.items,
        response,
        response?.data,
        response?.projects,
        response?.data?.projects,
        response?.results,
        response?.data?.results,
        response?.data?.data,
      ].find(Array.isArray);
      setProjects(data ?? []);
    } catch (err: unknown) {
      if (requestId !== searchRequestId.current) return;
      console.error("Property search error:", err);
      if (axios.isAxiosError<{ message?: unknown }>(err)) {
        const message = err.response?.data?.message;
        setError(
          typeof message === "string" && message
            ? message
            : err.message || "Unable to search properties."
        );
      } else {
        setError(err instanceof Error ? err.message : "Unable to search properties.");
      }
      setProjects([]);
    } finally {
      if (requestId === searchRequestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void runSearch({});
    }, 0);
    return () => window.clearTimeout(timer);
  }, [runSearch]);

  const selectLocation = () => new Promise<
    { name: string; latitude: number; longitude: number } | undefined
  >((resolve) => {
    if (!navigator.geolocation) {
      setError("Location access is not supported by this browser.");
      resolve(undefined);
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const next = {
          name: "Current location",
          latitude: coords.latitude,
          longitude: coords.longitude,
        };
        setLocation(next);
        setLocating(false);
        resolve(next);
      },
      () => {
        setError("Location permission was denied.");
        setLocating(false);
        resolve(undefined);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });

  return (
    <main className="property-search-page">
      <section className="property-search-header">
        
        <SearchBar
          onSearch={runSearch}
          location={location}
          onLocationClick={selectLocation}
          onLocationChange={setLocation}
        />
        {locating && <p className="property-search-location-status">Finding your location...</p>}
      </section>

      {loading ? (
        <PropertiesLoading count={6} />
      ) : error ? (
        <p className="property-search-status property-search-error" role="alert">
          {error}
        </p>
      ) : projects.length ? (
        <section className="property-search-results" aria-label="Property search results">
          {projects.map((project, index) => (
            <PropertyCard
              key={String(project.id ?? project._id ?? project.slug ?? index)}
              property={project}
            />
          ))}
        </section>
      ) : (
        <p className="property-search-status">No properties found.</p>
      )}
    </main>
  );
}