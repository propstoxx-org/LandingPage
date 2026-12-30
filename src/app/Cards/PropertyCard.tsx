"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { useFavourites } from "../context/FavouritesContext";
import PropertyDetailsView from "./PropertyDetailsView";
import "./PropertyCard.css";
import "./PropertyCard.favourite.css";

/* ==================== Helpers ==================== */

// API shape is not fully known yet, so property fields are loosely typed
export type Property = Record<string, any>;

const isEmpty = (v: unknown) => v === null || v === undefined || v === "";

function parseNumeric(value: unknown) {
  if (isEmpty(value) || typeof value === "boolean") return null;
  const cleaned = typeof value === "string" ? value.replace(/,/g, "").trim() : value;
  if (cleaned === "") return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

/** Rejects javascript:, data:, and protocol-relative // URLs. */
function sanitizeUrl(rawUrl: unknown) {
  if (typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    return ["https:", "http:"].includes(parsed.protocol) ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function formatEnumLabel(str: string) {
  if (!/^[A-Za-z0-9]+(?:_[A-Za-z0-9]+)+$/.test(str)) return str;
  return str
    .toLowerCase()
    .split("_")
    .map((w: string) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

const inrCompact = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
const inrWhole = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

export function formatPrice(value: unknown) {
  const num = parseNumeric(value);
  if (num === null || num <= 0) return "Price on request";
  if (num >= 10_000_000) return `₹${inrCompact.format(num / 10_000_000)} Cr`;
  if (num >= 100_000) return `₹${inrCompact.format(num / 100_000)} L`;
  return `₹${inrWhole.format(num)}`;
}

function formatNumber(value: unknown) {
  if (isEmpty(value)) return null;
  const num = parseNumeric(value);
  return num !== null ? inrWhole.format(num) : String(value).trim();
}

function displayValue(value: any): string {
  if (isEmpty(value)) return "Not available";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) {
    const items: string[] = value.map(displayValue).filter((v: string) => v !== "Not available");
    return items.length ? items.join(", ") : "Not available";
  }
  if (typeof value === "object") {
    const c = value.label ?? value.name ?? value.title ?? value.value ?? value.type;
    return isEmpty(c) ? "Not available" : formatEnumLabel(String(c).trim());
  }
  const text = String(value).trim();
  return text ? formatEnumLabel(text) : "Not available";
}

function getLandArea(value: unknown) {
  const num = parseNumeric(value);
  return num === null || num <= 0 ? null : `${(num / 43560).toFixed(2)} Acre`;
}

function getPriceRange(property: Property) {
  const valid = [property?.minPrice, property?.maxPrice]
    .map(parseNumeric)
    .filter((n): n is number => n !== null && n > 0)
    .sort((a, b) => a - b);
  if (valid.length) return [...new Set(valid.map(formatPrice))].join(" – ");

  if (!isEmpty(property?.price)) {
    const n = parseNumeric(property.price);
    return n !== null && n > 0 ? formatPrice(n) : displayValue(property.price);
  }
  return "Price on request";
}

function getProjectImages(assets: any, fallbackImages: any): string[] {
  const assetUrls = (Array.isArray(assets) ? assets : [])
    .filter((a: any) => ["project", "image", "project_image"].includes(a?.type))
    .map((a: any) => sanitizeUrl(a.url))
    .filter((u: string | null): u is string => !!u);
  const fallback = (Array.isArray(fallbackImages) ? fallbackImages : [])
    .map(sanitizeUrl)
    .filter((u: string | null): u is string => !!u);
  return Array.from(new Set(assetUrls.length ? assetUrls : fallback));
}

function getLocation(property: Property) {
  const parts = [property?.subLocality, property?.locality, property?.city]
    .filter((p) => typeof p === "string" && p.trim())
    .map((p) => p.trim());
  const deduped = parts.filter(
    (p, i) => parts.findIndex((x) => x.toLowerCase() === p.toLowerCase()) === i
  );
  return deduped.join(", ") || (typeof property?.place === "string" ? property.place.trim() : "");
}

function getChips(property: Property) {
  const seen = new Set();
  return [property.projectType, property.status, property.projectStatus]
    .map(displayValue)
    .filter((label) => {
      const key = label.toLowerCase();
      if (label === "Not available" || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

/* ==================== Icons ==================== */

const ICONS = {
  pin: "M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM12 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z",
  left: "M15 18l-6-6 6-6",
  right: "M9 18l6-6-6-6",
  image: "M3 3h18v18H3zM21 15l-5-5L5 21",
  layers: "M12 2 2 7l10 5 10-5-10-5ZM2 17l10 5 10-5M2 12l10 5 10-5",
  area: "M3 3h18v18H3zM9 3v18M3 9h18",
  building: "M3 21h18M5 21V7l8-4v18M19 21V11l-6-4",
  heart:
    "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z",
};

type IconProps = { name: keyof typeof ICONS; size?: number; filled?: boolean };

function Icon({ name, size = 16, filled = false }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

/* ==================== Favourite Button ==================== */

function FavouriteButton({ property, variant = "overlay" }: { property: Property; variant?: string }) {
  const { isFavourite, toggleFavourite } = useFavourites();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const projectId =
    property?.id ??
    property?._id ??
    property?.projectId ??
    property?.project_id ??
    property?.uuid ??
    property?.slug;
  const hasId = !isEmpty(projectId);
  const fav = hasId ? isFavourite(projectId) : false;

  function showMessage(text: string) {
    setMessage(text);
    setTimeout(() => setMessage(""), 3000);
  }

  async function handleClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!hasId) return showMessage("Project id missing");
    if (busy) return;

    setBusy(true);
    try {
      await toggleFavourite(projectId);
    } catch (error: any) {
      const status = error?.response?.status;
      if (error?.message === "NOT_LOGGED_IN" || status === 401) {
        showMessage("Please log in to save favourites");
      } else if (status) {
        showMessage(`Request failed (${status})`);
      } else {
        showMessage("Network error, check API URL / CORS");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className={`pc2-fav-btn pc2-fav-${variant} ${fav ? "is-active" : ""}`}
        onClick={handleClick}
        aria-busy={busy}
        aria-pressed={fav}
        aria-label={fav ? "Remove from favourites" : "Add to favourites"}
      >
        <Icon name="heart" size={18} filled={fav} />
      </button>
      {message && (
        <span className={`pc2-fav-msg pc2-fav-msg-${variant}`} role="status">
          {message}
        </span>
      )}
    </>
  );
}

/* ==================== Image Slider ==================== */

type SliderProps = {
  images?: string[];
  alt?: string;
  className?: string;
  badge?: string | null;
  topAction?: React.ReactNode;
};

export function ImageSlider({ images = [], alt = "Property", className = "", badge = null, topAction = null }: SliderProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [failed, setFailed] = useState(() => new Set<string>());
  const touchStart = useRef<number | null>(null);
  const imageKey = images.join("|");

  const valid = images.filter((src) => typeof src === "string" && src && !failed.has(src));
  const total = valid.length;
  const index = Math.min(activeIndex, Math.max(total - 1, 0));

  useEffect(() => {
    setActiveIndex(0);
    setFailed(new Set());
  }, [imageKey]);

  const step = (d: number) => total > 1 && setActiveIndex((index + d + total) % total);

  function handleTouchEnd(e: React.TouchEvent) {
    if (touchStart.current === null) return;
    const delta = e.changedTouches[0].clientX - touchStart.current;
    touchStart.current = null;
    if (Math.abs(delta) > 40) step(delta < 0 ? 1 : -1);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      step(e.key === "ArrowLeft" ? -1 : 1);
    }
  }

  return (
    <div
      className={`pc2-slider ${total > 1 ? "has-controls" : ""} ${topAction ? "has-action" : ""} ${className}`.trim()}
      role="region"
      aria-roledescription="carousel"
      aria-label={`${alt} gallery`}
      tabIndex={total > 1 ? 0 : undefined}
      onKeyDown={handleKeyDown}
      onTouchStart={(e) => {
        touchStart.current = e.touches[0].clientX;
      }}
      onTouchEnd={handleTouchEnd}
    >
      {total > 0 ? (
        <div className="pc2-slider-track" style={{ transform: `translate3d(-${index * 100}%, 0, 0)` }}>
          {valid.map((src, i) => (
            <img
              key={src}
              src={src}
              alt={`${alt} view ${i + 1} of ${total}`}
              loading={i === 0 ? "eager" : "lazy"}
              draggable="false"
              onError={() => setFailed((prev) => new Set(prev).add(src))}
            />
          ))}
        </div>
      ) : (
        <div className="pc2-no-image">
          <Icon name="image" size={28} />
          <span>Gallery coming soon</span>
        </div>
      )}

      {badge && (
        <span className="pc2-status-pill">
          <span className="pc2-pulse-dot" aria-hidden="true" />
          {badge}
        </span>
      )}
      {topAction}

      {total > 1 && (
        <>
          <span className="pc2-counter" aria-hidden="true">{index + 1} / {total}</span>
          <button type="button" className="pc2-nav-btn pc2-prev" onClick={() => step(-1)} aria-label="Previous photo">
            <Icon name="left" />
          </button>
          <button type="button" className="pc2-nav-btn pc2-next" onClick={() => step(1)} aria-label="Next photo">
            <Icon name="right" />
          </button>
          <div className="pc2-progress-bars" role="group" aria-label="Choose photo">
            {valid.map((src, i) => (
              <button
                key={src}
                type="button"
                className={`pc2-bar ${index === i ? "active" : ""}`}
                onClick={() => setActiveIndex(i)}
                aria-label={`Photo ${i + 1} of ${total}`}
              >
                <span />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* ==================== Card Front ==================== */

export function PropertyOverview({ property, onViewDetails }: { property: Property; onViewDetails?: () => void }) {
  const { name, segment, landAreaSqft, numberOfUnits, totalFloors, assets, rtbEnabled } = property;
  const images = useMemo(() => getProjectImages(assets, property.images), [assets, property.images]);
  const location = getLocation(property);
  const chips = getChips(property);
  const units = formatNumber(numberOfUnits);
  const floors = formatNumber(totalFloors);

  const metrics: { label: string; value: string; icon: keyof typeof ICONS }[] = [
    { label: "Segment", value: displayValue(segment), icon: "layers" },
    { label: "Land Area", value: getLandArea(landAreaSqft) || "Not available", icon: "area" },
    ...(units ? [{ label: "Total Units", value: units, icon: "building" as const }] : []),
    ...(floors ? [{ label: "Floors", value: floors, icon: "layers" as const }] : []),
  ];

  return (
    <section className="pc2-page">
      <div className="pc2-scroll-area">
        <div className="pc2-hero-pad">
          <ImageSlider
            images={images}
            alt={name || "Property"}
            badge={rtbEnabled ? "Ready to Buy" : null}
            topAction={<FavouriteButton property={property} />}
          />
        </div>

        <div className="pc2-overview-content">
          {chips.length > 0 && (
            <div className="pc2-eyebrow-row">
              {chips.map((chip) => (
                <span key={chip} className="pc2-tag">{chip}</span>
              ))}
            </div>
          )}
          <h2 className="pc2-title">{name || "Untitled Property"}</h2>
          {location && (
            <p className="pc2-location">
              <Icon name="pin" size={14} />
              <span>{location}</span>
            </p>
          )}
          <div className="pc2-price-card">
            <div>
              <span className="pc2-price-label">Price Range</span>
              <strong className="pc2-price-value">{getPriceRange(property)}</strong>
            </div>
            {rtbEnabled && <span className="pc2-verified-chip">Ready to Buy</span>}
          </div>
          <div className="pc2-bento-grid">
            {metrics.map((item) => (
              <div key={item.label} className="pc2-bento-tile">
                <div className="pc2-tile-head">
                  <Icon name={item.icon} size={13} />
                  <span>{item.label}</span>
                </div>
                <strong>{item.value}</strong>
              </div>
            ))}
          </div>
        </div>
      </div>

      {onViewDetails && (
        <div className="pc2-sticky-footer">
          <button type="button" className="pc2-primary-btn" onClick={onViewDetails}>
            <span>View Details</span>
            <Icon name="right" />
          </button>
        </div>
      )}
    </section>
  );
}

/* ==================== Main Property Card ==================== */

type PropertyCardProps = {
  property: Property;
  className?: string;
  defaultPage?: "overview" | "details";
  onEnquire?: (property: Property) => void;
};

export default function PropertyCard({ property, className = "", defaultPage = "overview", onEnquire }: PropertyCardProps) {
  const [showDetails, setShowDetails] = useState(defaultPage === "details");
  const [mounted, setMounted] = useState(false);
  const inline = defaultPage === "details";

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    setShowDetails(defaultPage === "details");
  }, [property?.id, property?._id, property?.name, defaultPage]);

  // Full-screen mode: lock page scroll and close with Escape
  useEffect(() => {
    if (inline || !showDetails) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => e.key === "Escape" && setShowDetails(false);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [inline, showDetails]);

  if (!property) return null;

  const details = (
    <PropertyDetailsView
      property={property}
      images={getProjectImages(property.assets, property.images)}
      priceText={getPriceRange(property)}
      place={getLocation(property)}
      favouriteButton={<FavouriteButton property={property} variant="inline" />}
      onBack={() => setShowDetails(false)}
      onEnquire={onEnquire}
    />
  );
  const overview = <PropertyOverview property={property} onViewDetails={() => setShowDetails(true)} />;

  return (
    <>
      <article
        className={`property-card ${inline ? "" : "pc2-split"} ${className}`.trim()}
        aria-label={property.name || "Property card"}
      >
        <div className="pc2-stage">{inline && showDetails ? details : overview}</div>
      </article>

      {!inline &&
        showDetails &&
        mounted &&
        createPortal(
          <div className="pc2-overlay">
            <article
              className="property-card pc2-card-full"
              role="dialog"
              aria-modal="true"
              aria-label={`${property.name || "Property"} details`}
            >
              <div className="pc2-stage">{details}</div>
            </article>
          </div>,
          document.body
        )}
    </>
  );
}