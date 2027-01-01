"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import {
  AdvancedSearch,
  type AdvancedSearchPayload,
} from "../service/PrpertyServices";
import PropertyCard from "../Cards/PropertyCard";
import PropertiesLoading from "../components/PropertiesLoading";
import "./page.css";

type LocationData = {
  name: string;
  latitude: number;
  longitude: number;
};

type Props = {
  onSearch: (payload: AdvancedSearchPayload) => void | Promise<void>;
  location?: LocationData;
  onLocationClick?: () => Promise<LocationData | undefined>;
  onLocationChange: (location?: LocationData) => void;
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
  geometry?: {
    coordinates?: number[];
  };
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
    ].filter(
      (part): part is string =>
        typeof part === "string" && !!part.trim()
    );

    const text = parts
      .filter(
        (part, index) =>
          parts.findIndex(
            (other) =>
              other.toLowerCase() === part.toLowerCase()
          ) === index
      )
      .join(", ");

    if (!text) return [];

    return [
      {
        placeId: `${properties.osm_type ?? "place"}-${
          properties.osm_id ?? `${longitude},${latitude}`
        }`,
        text,
        latitude,
        longitude,
      },
    ];
  });
}

const PROJECT_TYPES = [
  "Apartment",
  "Villa",
  "Bungalow",
  "Penthouse",
  "Duplex",
];

// Slider stops in rupees. End stops mean no limit.
const BUDGETS = [
  2500000,
  5000000,
  10000000,
  20000000,
  30000000,
  40000000,
  50000000,
  100000000,
];

const LAST = BUDGETS.length - 1;

const money = (value: number) =>
  value >= 1e7
    ? `${value / 1e7}Cr`
    : `${value / 1e5}L`;

const budgetIndex = (
  value: string | undefined,
  fallback: number
) => {
  if (!value) return fallback;

  const index = BUDGETS.indexOf(Number(value));

  return index >= 0 ? index : fallback;
};

const SELECTS = [
  {
    key: "segment",
    label: "Segment",
    options: [
      "Luxury",
      "Ultra-Luxury",
      "Mid-range",
      "Affordable",
    ],
  },
  {
    key: "status",
    label: "Project status",
    options: [
      "Ready to move in",
      "Ready for possession",
      "Under construction",
      "Upcoming",
    ],
  },
  {
    key: "developerCategory",
    label: "Developer category",
    options: [
      "Residential Real Estate",
      "Commercial Real Estate",
      "Precast & Modular Construction",
      "Green & Sustainable Development",
      "Luxury & High-End Developers",
      "Build-to-Suit & Turnkey Developers",
      "A+",
    ],
  },
  {
    key: "constructionType",
    label: "Construction type",
    options: [
      "RCC (Reinforced Cement Concrete)",
      "Steel Frame Construction",
      "Precast Concrete Construction",
      "Brick Masonry Construction",
      "Wooden Construction",
      "Glass & Aluminum Structures",
      "RCC Road",
    ],
  },
] as const;

function SearchBar({
  onSearch,
  location,
  onLocationClick,
  onLocationChange,
}: Props) {
  const [typed, setTyped] = useState<string | null>(null);
  const [locationError, setLocationError] = useState("");

  const requestId = useRef(0);

  const [suggestions, setSuggestions] = useState<Prediction[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [inSheet, setInSheet] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  const [applied, setApplied] = useState<
    Record<string, string>
  >({});

  const [draft, setDraft] = useState<
    Record<string, string>
  >({});

  const [showBudget, setShowBudget] = useState(false);

  const sheet = useRef<HTMLDialogElement>(null);

  const set = (key: string, value: string) => {
    setDraft((current) => ({
      ...current,
      [key]: value,
    }));
  };

  const close = () => sheet.current?.close();

  const low = budgetIndex(draft.minPrice, 0);
  const high = budgetIndex(draft.maxPrice, LAST);

  const setBudget = (min: number, max: number) => {
    set("minPrice", min > 0 ? String(BUDGETS[min]) : "");
    set("maxPrice", max < LAST ? String(BUDGETS[max]) : "");
  };

  const search = (
    filters: Record<string, string>,
    place = location
  ) => {
    const { minPrice, maxPrice, ...rest } = filters;

    const payload: AdvancedSearchPayload = Object.fromEntries(
      Object.entries(rest).filter(([, value]) => value)
    );

    if (minPrice) {
      payload.minPrice = Number(minPrice);
    }

    if (maxPrice) {
      payload.maxPrice = Number(maxPrice);
    }

    if (place) {
      payload.latitude = place.latitude;
      payload.longitude = place.longitude;
      payload.radius = 50000;
    }

    void onSearch(payload);
  };

  // Cancel any older location lookup.
  const stopSuggesting = () => {
    requestId.current += 1;
    window.clearTimeout(timer.current);
    setSuggestions([]);
    setActive(-1);
  };

  // Used for suggestions while typing and when Enter is pressed.
  const fetchLocation = async (
    input: string
  ): Promise<Prediction[]> => {
    const response = await fetch(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(
        input
      )}&limit=5&lang=en&bbox=68.1,6.5,97.4,35.7`
    );

    if (!response.ok) {
      throw new Error(
        `Location search failed (${response.status})`
      );
    }

    const result: unknown = await response.json();

    return parsePhotonResults(result);
  };

  // Show suggestions shortly after the user stops typing.
  const type = (value: string) => {
    setTyped(value);
    setLocationError("");
    stopSuggesting();
    setOpen(true);

    const query = value.trim();

    if (query.length >= 3) {
      const currentRequest = requestId.current;

      timer.current = window.setTimeout(async () => {
        try {
          const results = await fetchLocation(query);

          if (currentRequest === requestId.current) {
            setSuggestions(results);
          }
        } catch (err) {
          console.error("Location suggestion error:", err);
        }
      }, 350);
    }

    if (!value.trim() && location) {
      onLocationChange(undefined);
      search(applied, undefined);
    }
  };

  // Apply the selected location.
  const choose = (prediction: Prediction) => {
    const next: LocationData = {
      name: prediction.text,
      latitude: prediction.latitude,
      longitude: prediction.longitude,
    };

    stopSuggesting();
    onLocationChange(next);
    setTyped(null);
    setLocationError("");

    search(applied, next);
  };

  // Resolve the typed location when Enter is pressed.
  const submit = async () => {
    const value = typed?.trim();

    if (!value) {
      search(applied);
      return;
    }

    stopSuggesting();

    const currentRequest = requestId.current;

    try {
      const results = await fetchLocation(value);

      if (currentRequest !== requestId.current) {
        return;
      }

      if (results.length > 0) {
        choose(results[0]);
      } else {
        setLocationError("No matching location found.");
      }
    } catch (err) {
      console.error("Location search error:", err);

      if (currentRequest === requestId.current) {
        setLocationError(
          "Unable to search locations. Please try again."
        );
      }
    }
  };

  // Use the browser's current location.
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

      setLocationError(
        "Unable to get your current location."
      );
    }
  };

  useEffect(() => {
    return () => {
      requestId.current += 1;
      window.clearTimeout(timer.current);
    };
  }, []);

  return (
    <>
      <div
        className="sb-search"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            stopSuggesting();
          }
        }}
      >
        <div className="sb-bar">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <path d="m17 17 4 4" />
          </svg>

          <input
            type="search"
            value={typed ?? location?.name ?? ""}
            placeholder="Search location"
            aria-label="Search location"
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => type(event.target.value)}
            onFocus={() => {
              setInSheet(false);
              setOpen(true);
            }}
            onBlur={() => setOpen(false)}
            onKeyDown={(event) => {
              const count = open ? suggestions.length : 0;

              if (event.key === "ArrowDown" && count) {
                event.preventDefault();
                setActive((active + 1) % count);
              } else if (event.key === "ArrowUp" && count) {
                event.preventDefault();
                setActive(active <= 0 ? count - 1 : active - 1);
              } else if (event.key === "Escape" && count) {
                event.preventDefault();
              } else if (event.key === "Enter") {
                event.preventDefault();

                if (count && active >= 0) {
                  choose(suggestions[active]);
                } else {
                  void submit();
                }
              }
            }}
          />

          <button
            type="button"
            className="sb-filter"
            aria-label="Filters"
            onClick={() => {
              setDraft(applied);
              sheet.current?.showModal();
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 7h2M13 7h8M3 17h8M19 17h2" />
              <circle cx="9" cy="7" r="3.5" />
              <circle cx="15" cy="17" r="3.5" />
            </svg>
          </button>
        </div>

        {open && !inSheet && suggestions.length > 0 && (
          <div style={{ position: "relative" }}>
            <ul
              aria-label="Location suggestions"
              style={{
                position: "absolute",
                top: 6,
                left: 0,
                right: 0,
                zIndex: 100,
                margin: 0,
                padding: 6,
                listStyle: "none",
                background: "#fff",
                border: "1px solid #ddd",
                borderRadius: 14,
                boxShadow: "0 10px 30px rgba(0, 0, 0, 0.15)",
              }}
            >
              {suggestions.map((item, index) => (
                <li key={`${item.placeId}-${index}`}>
                  <button
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => choose(item)}
                    style={{
                      width: "100%",
                      padding: "11px 12px",
                      border: 0,
                      borderRadius: 8,
                      background: index === active ? "#fdecee" : "transparent",
                      color: "#161821",
                      font: "inherit",
                      fontSize: 14,
                      textAlign: "left",
                      cursor: "pointer",
                    }}
                  >
                    📍 {item.text}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {locationError && (
        <p
          className="property-search-status property-search-error"
          role="alert"
        >
          {locationError}
        </p>
      )}

      <dialog
        ref={sheet}
        className="sb-sheet"
        aria-label="Apply filters"
        onClose={() => {
          stopSuggesting();
          setTyped(null);
          setLocationError("");
        }}
      >
        <header>
          <b>APPLY FILTERS</b>

          <button
            type="button"
            className="sb-close"
            onClick={close}
            aria-label="Close"
          >
            ✕
          </button>
        </header>

        <div className="sb-body">
          <span className="sb-label">Location</span>

          <input
            type="search"
            className="sb-field"
            value={typed ?? location?.name ?? ""}
            placeholder="Type a location"
            aria-label="Filter location"
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => type(event.target.value)}
            onFocus={(event) => {
              setInSheet(true);
              setOpen(true);
              event.target.select();
            }}
            onBlur={() => setOpen(false)}
            onKeyDown={(event) => {
              if (event.key === "Escape" && suggestions.length) {
                event.preventDefault();
                stopSuggesting();
              } else if (event.key === "Enter") {
                event.preventDefault();
                void submit();
              }
            }}
          />

          {open &&
            inSheet &&
            suggestions.map((item, index) => (
              <button
                type="button"
                className="sb-field"
                key={`${item.placeId}-${index}`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(item)}
              >
                <span style={{ textAlign: "left" }}>{item.text}</span>
              </button>
            ))}

          {locationError && (
            <p className="property-search-error" role="alert">
              {locationError}
            </p>
          )}

          <button
            type="button"
            className="sb-field"
            onClick={() => void selectCurrentLocation()}
          >
            <span>📍 Use current location</span>
            <span>›</span>
          </button>

          <span className="sb-label">Budget</span>

          {showBudget ? (
            <div className="sb-budget">
              <div className="sb-range">
                <div className="sb-track">
                  <i
                    style={{
                      left: `${(low / LAST) * 100}%`,
                      right: `${
                        100 - (high / LAST) * 100
                      }%`,
                    }}
                  />
                </div>

                <input
                  type="range"
                  min={0}
                  max={LAST}
                  value={low}
                  aria-label="Minimum budget"
                  aria-valuetext={money(BUDGETS[low])}
                  onChange={(event) =>
                    setBudget(
                      Math.min(
                        Number(event.target.value),
                        high - 1
                      ),
                      high
                    )
                  }
                />

                <input
                  type="range"
                  min={0}
                  max={LAST}
                  value={high}
                  aria-label="Maximum budget"
                  aria-valuetext={money(BUDGETS[high])}
                  onChange={(event) =>
                    setBudget(
                      low,
                      Math.max(
                        Number(event.target.value),
                        low + 1
                      )
                    )
                  }
                />
              </div>

              <div className="sb-budget-row">
                <span>
                  {money(BUDGETS[low])} -{" "}
                  {high === LAST
                    ? "No limit"
                    : money(BUDGETS[high])}
                </span>

                <button
                  type="button"
                  aria-label="Done"
                  onClick={() => setShowBudget(false)}
                >
                  ✓
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="sb-field"
              onClick={() => setShowBudget(true)}
            >
              <span>
                ₹{" "}
                {draft.minPrice || draft.maxPrice
                  ? `${money(
                      BUDGETS[low]
                    )} - ${
                      high === LAST
                        ? "No limit"
                        : money(BUDGETS[high])
                    }`
                  : "Any"}
              </span>

              <span>›</span>
            </button>
          )}

          <span className="sb-label">Project type</span>

          <div className="sb-chips">
            {["", ...PROJECT_TYPES].map((projectType) => (
              <button
                type="button"
                key={projectType}
                aria-pressed={
                  (draft.projectType ?? "") === projectType
                }
                onClick={() =>
                  set("projectType", projectType)
                }
              >
                {projectType || "Any"}
              </button>
            ))}
          </div>

          <div className="sb-grid">
            {SELECTS.map(({ key, label, options }) => (
              <label key={key} className="sb-half">
                <span className="sb-label">{label}</span>

                <select
                  className="sb-field"
                  value={draft[key] ?? ""}
                  onChange={(event) =>
                    set(key, event.target.value)
                  }
                >
                  <option value="">Any</option>

                  {options.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </div>

        <footer>
          <button type="button" onClick={close}>
            Cancel
          </button>

          <button
            type="button"
            className="sb-apply"
            onClick={() => {
              setApplied(draft);
              search(draft);
              close();
            }}
          >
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
    LocationData | undefined
  >();

  const [locating, setLocating] = useState(false);

  const runSearch = useCallback(
    async (payload: AdvancedSearchPayload) => {
      const requestId = ++searchRequestId.current;

      try {
        setLoading(true);
        setError("");

        const response = await AdvancedSearch(payload);

        if (requestId !== searchRequestId.current) {
          return;
        }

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
        if (requestId !== searchRequestId.current) {
          return;
        }

        console.error("Property search error:", err);

        if (axios.isAxiosError<{ message?: unknown }>(err)) {
          const message = err.response?.data?.message;

          setError(
            typeof message === "string" && message
              ? message
              : err.message || "Unable to search properties."
          );
        } else {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to search properties."
          );
        }

        setProjects([]);
      } finally {
        if (requestId === searchRequestId.current) {
          setLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void runSearch({});
    }, 0);

    return () => window.clearTimeout(timer);
  }, [runSearch]);

  const selectLocation = () =>
    new Promise<LocationData | undefined>((resolve) => {
      if (!navigator.geolocation) {
        setError(
          "Location access is not supported by this browser."
        );

        resolve(undefined);
        return;
      }

      setLocating(true);

      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          const next: LocationData = {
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
        {
          enableHighAccuracy: true,
          timeout: 10000,
        }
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

        {locating && (
          <p className="property-search-location-status">
            Finding your location...
          </p>
        )}
      </section>

      {loading ? (
        <PropertiesLoading count={6} />
      ) : error ? (
        <p
          className="property-search-status property-search-error"
          role="alert"
        >
          {error}
        </p>
      ) : projects.length ? (
        <section
          className="property-search-results"
          aria-label="Property search results"
        >
          {projects.map((project, index) => (
            <PropertyCard
              key={String(
                project.id ??
                  project._id ??
                  project.slug ??
                  index
              )}
              property={project}
            />
          ))}
        </section>
      ) : (
        <p className="property-search-status">
          No properties found.
        </p>
      )}
    </main>
  );
}