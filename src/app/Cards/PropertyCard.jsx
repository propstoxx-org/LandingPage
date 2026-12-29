"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { useFavourites } from "../context/FavouritesContext";
import "./PropertyCard.css";
import "./PropertyCard.favourite.css";

/* ==================== Data Normalization & Security ==================== */

const INTERNAL_KEYS = new Set([
  "id",
  "_id",
  "__v",
  "uuid",
  "slug",
  "createdat",
  "updatedat",
  "deletedat",
  "created_at",
  "updated_at",
  "deleted_at",
  "createdby",
  "updatedby",
  "userid",
  "user_id",
  "tenantid",
  "tenant_id",
  "orgid",
  "org_id",
  "builderid",
  "builder_id",
  "isdeleted",
  "is_deleted",
]);

const HANDLED_PROJECT_KEYS = new Set([
  "name",
  "description",
  "minPrice",
  "maxPrice",
  "price",
  "subLocality",
  "locality",
  "city",
  "place",
  "projectType",
  "status",
  "projectStatus",
  "segment",
  "totalFloors",
  "numberOfUnits",
  "landAreaSqft",
  "constructionType",
  "developerCategory",
  "address",
  "location",
  "rtbEnabled",
  "assets",
  "images",
  "builder",
]);

function isEmpty(value) {
  return value === null || value === undefined || value === "";
}

function parseNumeric(value) {
  if (isEmpty(value) || typeof value === "boolean") return null;
  const cleaned = typeof value === "string" ? value.replace(/,/g, "").trim() : value;
  if (cleaned === "") return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

/** Rejects javascript:, data:, and protocol-relative // URLs. */
function sanitizeUrl(rawUrl) {
  if (typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:"
      ? parsed.toString()
      : null;
  } catch {
    return null;
  }
}

function sanitizePhone(rawPhone) {
  if (isEmpty(rawPhone)) return null;
  const display = String(rawPhone).trim();
  const dialable = display.replace(/[^\d+]/g, "");
  if (dialable.replace(/\D/g, "").length < 3) return null;
  return { display, href: `tel:${dialable}` };
}

function sanitizeEmail(rawEmail) {
  if (isEmpty(rawEmail)) return null;
  const trimmed = String(rawEmail).trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return null;
  return { display: trimmed, href: `mailto:${trimmed}` };
}

function formatEnumLabel(str) {
  if (/^[A-Za-z0-9]+(?:_[A-Za-z0-9]+)+$/.test(str)) {
    return str
      .toLowerCase()
      .split("_")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  }
  return str;
}

function humanizeKey(key) {
  return String(key)
    .replace(/_/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

const inrCompact = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
const inrWhole = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

export function formatPrice(value) {
  const num = parseNumeric(value);
  if (num === null || num <= 0) return "Price on request";

  if (num >= 10_000_000) return `₹${inrCompact.format(num / 10_000_000)} Cr`;
  if (num >= 100_000) return `₹${inrCompact.format(num / 100_000)} L`;
  return `₹${inrWhole.format(num)}`;
}

function formatNumber(value) {
  if (isEmpty(value)) return null;
  const num = parseNumeric(value);
  return num !== null ? inrWhole.format(num) : String(value).trim();
}

function displayValue(value) {
  if (isEmpty(value)) return "Not available";
  if (typeof value === "boolean") return value ? "Yes" : "No";

  if (Array.isArray(value)) {
    const items = value
      .map((item) => (isEmpty(item) ? null : displayValue(item)))
      .filter((item) => item && item !== "Not available");
    return items.length ? items.join(", ") : "Not available";
  }

  if (typeof value === "object") {
    const candidate = value.label ?? value.name ?? value.title ?? value.value ?? value.type;
    return !isEmpty(candidate) ? formatEnumLabel(String(candidate).trim()) : "Not available";
  }

  const text = String(value).trim();
  return text ? formatEnumLabel(text) : "Not available";
}

function getLandArea(value) {
  const num = parseNumeric(value);
  if (num === null || num <= 0) return null;
  num=num/43560;
  return `${inrWhole.format(num)} Acre`;
}

function getPriceRange(property) {
  const min = parseNumeric(property?.minPrice);
  const max = parseNumeric(property?.maxPrice);
  const validMin = min !== null && min > 0 ? min : null;
  const validMax = max !== null && max > 0 ? max : null;

  if (validMin !== null && validMax !== null) {
    const [low, high] = validMin <= validMax ? [validMin, validMax] : [validMax, validMin];
    return low === high
      ? formatPrice(low)
      : `${formatPrice(low)} – ${formatPrice(high)}`;
  }

  if (validMin !== null) return formatPrice(validMin);
  if (validMax !== null) return formatPrice(validMax);

  if (!isEmpty(property?.price)) {
    const numeric = parseNumeric(property.price);
    return numeric !== null && numeric > 0
      ? formatPrice(numeric)
      : displayValue(property.price);
  }

  return "Price on request";
}

function getProjectImages(assets = [], fallbackImages = []) {
  const assetUrls = Array.isArray(assets)
    ? assets
        .filter(
          (a) =>
            a &&
            typeof a === "object" &&
            (a.type === "project" || a.type === "image" || a.type === "project_image")
        )
        .map((a) => sanitizeUrl(a.url))
        .filter(Boolean)
    : [];

  const fallbackUrls = Array.isArray(fallbackImages)
    ? fallbackImages.map(sanitizeUrl).filter(Boolean)
    : [];

  return Array.from(new Set(assetUrls.length ? assetUrls : fallbackUrls));
}

function getBrochureAssets(assets = []) {
  if (!Array.isArray(assets)) return [];
  const seen = new Set();

  return assets
    .filter(
      (a) =>
        a &&
        typeof a === "object" &&
        (a.type === "documents" || a.type === "brochure" || a.type === "pdf")
    )
    .map((a, idx) => {
      const url = sanitizeUrl(a.url);
      if (!url || seen.has(url)) return null;
      seen.add(url);
      return {
        url,
        label: a.name || a.title || (idx === 0 ? "Download Brochure" : `Document ${idx + 1}`),
      };
    })
    .filter(Boolean);
}

function getLocation(property) {
  if (!property) return "";
  const parts = [property.subLocality, property.locality, property.city]
    .filter((p) => typeof p === "string" && p.trim())
    .map((p) => p.trim());

  const deduped = parts.filter(
    (p, i) => parts.findIndex((x) => x.toLowerCase() === p.toLowerCase()) === i
  );
  return deduped.join(", ") || (typeof property.place === "string" ? property.place.trim() : "");
}

function getChips(property) {
  if (!property) return [];
  const raw = [property.projectType, property.status, property.projectStatus]
    .filter((v) => !isEmpty(v))
    .map(displayValue)
    .filter((v) => v !== "Not available");

  const seen = new Set();
  return raw.filter((label) => {
    const key = label.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function getMapData(location, fallbackAddress) {
  if (location && typeof location === "object") {
    const lat = parseNumeric(location.lat ?? location.latitude);
    const lng = parseNumeric(location.lng ?? location.longitude);

    if (
      lat !== null &&
      lng !== null &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180
    ) {
      const coords = `${lat},${lng}`;
      return {
        coordsLabel: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        embedUrl: `https://maps.google.com/maps?q=${encodeURIComponent(coords)}&z=15&output=embed`,
        externalUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(coords)}`,
      };
    }
  }

  if (typeof fallbackAddress === "string" && fallbackAddress.trim()) {
    const query = fallbackAddress.trim();
    return {
      coordsLabel: null,
      embedUrl: `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=14&output=embed`,
      externalUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`,
    };
  }

  return null;
}

/** Extracts any extra API project fields not already rendered in core sections. */
function getExtraApiFields(property) {
  if (!property || typeof property !== "object") return { scalars: [], tagGroups: [] };

  const scalars = [];
  const tagGroups = [];

  for (const [key, value] of Object.entries(property)) {
    if (HANDLED_PROJECT_KEYS.has(key)) continue;
    if (INTERNAL_KEYS.has(key.toLowerCase())) continue;
    if (isEmpty(value)) continue;

    if (Array.isArray(value)) {
      const items = value
        .map((item) => displayValue(item))
        .filter((item) => item && item !== "Not available");
      if (items.length) {
        tagGroups.push({ key, label: humanizeKey(key), items });
      }
      continue;
    }

    if (typeof value === "object") {
      for (const [subKey, subVal] of Object.entries(value)) {
        if (INTERNAL_KEYS.has(subKey.toLowerCase()) || isEmpty(subVal)) continue;
        const formatted = displayValue(subVal);
        if (formatted !== "Not available") {
          scalars.push({
            key: `${key}.${subKey}`,
            label: `${humanizeKey(key)} · ${humanizeKey(subKey)}`,
            value: formatted,
          });
        }
      }
      continue;
    }

    const formatted =
      typeof value === "number" ? formatNumber(value) : displayValue(value);
    if (formatted && formatted !== "Not available") {
      scalars.push({ key, label: humanizeKey(key), value: formatted });
    }
  }

  return { scalars, tagGroups };
}

function getBuilderValue(builder, primary, fallback) {
  return builder?.[primary] ?? builder?.[fallback];
}

/* ==================== Clipboard Hook ==================== */

function useCopyFeedback() {
  const [copiedKey, setCopiedKey] = useState(null);
  const timerRef = useRef(null);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  async function copy(key, text) {
    if (!text || !navigator?.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  }

  return { copiedKey, copy };
}

/* ==================== Icons ==================== */

function Icon({ name, size = 16 }) {
  const props = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": "true",
  };

  switch (name) {
    case "pin":
      return (
        <svg {...props}>
          <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
          <circle cx="12" cy="10" r="2.5" />
        </svg>
      );
    case "left":
      return (
        <svg {...props} strokeWidth="2.25">
          <path d="M15 18l-6-6 6-6" />
        </svg>
      );
    case "right":
      return (
        <svg {...props} strokeWidth="2.25">
          <path d="M9 18l6-6-6-6" />
        </svg>
      );
    case "arrowUpRight":
      return (
        <svg {...props}>
          <path d="M7 17 17 7M7 7h10v10" />
        </svg>
      );
    case "download":
      return (
        <svg {...props}>
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="7 10 12 15 17 10" />
          <line x1="12" y1="15" x2="12" y2="3" />
        </svg>
      );
    case "image":
      return (
        <svg {...props} strokeWidth="1.6">
          <rect x="3" y="3" width="18" height="18" rx="3" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <path d="m21 15-5-5L5 21" />
        </svg>
      );
    case "layers":
      return (
        <svg {...props}>
          <polygon points="12 2 2 7 12 12 22 7 12 2" />
          <polyline points="2 17 12 22 22 17" />
          <polyline points="2 12 12 17 22 12" />
        </svg>
      );
    case "area":
      return (
        <svg {...props}>
          <path d="M21 3H3v18h18V3Z" />
          <path d="M9 3v18M3 9h18" />
        </svg>
      );
    case "building":
      return (
        <svg {...props}>
          <path d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-4" />
        </svg>
      );
    case "map":
      return (
        <svg {...props}>
          <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
          <line x1="9" y1="3" x2="9" y2="18" />
          <line x1="15" y1="6" x2="15" y2="21" />
        </svg>
      );
    case "phone":
      return (
        <svg {...props}>
          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
        </svg>
      );
    case "mail":
      return (
        <svg {...props}>
          <rect x="2" y="4" width="20" height="16" rx="2" />
          <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
        </svg>
      );
    case "copy":
      return (
        <svg {...props}>
          <rect x="9" y="9" width="13" height="13" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      );
    case "check":
      return (
        <svg {...props}>
          <polyline points="20 6 9 17 4 12" />
        </svg>
      );
    case "heart":
      return (
        <svg {...props}>
          <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" />
        </svg>
      );
    default:
      return null;
  }
}

/* ==================== Favourite Button ==================== */

function FavouriteButton({ property, variant = "overlay" }) {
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

  useEffect(() => {
    if (!hasId) {
      console.warn(
        "FavouriteButton: no id found on project. Available keys:",
        Object.keys(property || {})
      );
    }
  }, [hasId, property]);

  const fav = hasId ? isFavourite(projectId) : false;

  function showMessage(text) {
    setMessage(text);
    setTimeout(() => setMessage(""), 3000);
  }

  async function handleClick(e) {
    e.preventDefault();
    e.stopPropagation();
    console.log("[Favourite] clicked, id =", projectId, "busy =", busy);

    if (!hasId) {
      showMessage("Project id missing");
      return;
    }
    if (busy) return;

    setBusy(true);
    try {
      // calls setFavouriteProject / removeFavouriteProject under the hood
      await toggleFavourite(projectId);
      console.log("[Favourite] success");
    } catch (error) {
      const status = error?.response?.status;
      console.log(
        "[Favourite] failed. status:",
        status,
        "response:",
        error?.response?.data,
        "error:",
        error
      );

      if (error?.message === "NOT_LOGGED_IN" || status === 401) {
        showMessage("Please log in to save favourites");
        // or redirect to login / open your login modal here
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
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill={fav ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" />
        </svg>
      </button>

      {message && (
        <span className={`pc2-fav-msg pc2-fav-msg-${variant}`} role="status">
          {message}
        </span>
      )}
    </>
  );
}

/* ==================== Reusable Story-Bar Image Slider ==================== */

export function ImageSlider({
  images = [],
  alt = "Property",
  className = "",
  badge = null,
  topAction = null,
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [failedUrls, setFailedUrls] = useState(() => new Set());
  const touchStart = useRef(null);

  const imageKey = Array.isArray(images) ? images.join("|") : "";

  const validImages = useMemo(() => {
    if (!Array.isArray(images)) return [];
    return images.filter((src) => typeof src === "string" && src && !failedUrls.has(src));
  }, [images, failedUrls]);

  const totalImages = validImages.length;

  useEffect(() => {
    setActiveIndex(0);
    setFailedUrls(new Set());
  }, [imageKey]);

  useEffect(() => {
    if (activeIndex >= totalImages && totalImages > 0) {
      setActiveIndex(totalImages - 1);
    }
  }, [activeIndex, totalImages]);

  function previousImage() {
    if (totalImages < 2) return;
    setActiveIndex((c) => (c === 0 ? totalImages - 1 : c - 1));
  }

  function nextImage() {
    if (totalImages < 2) return;
    setActiveIndex((c) => (c === totalImages - 1 ? 0 : c + 1));
  }

  function handleTouchStart(e) {
    touchStart.current = e.touches[0].clientX;
  }

  function handleTouchEnd(e) {
    if (touchStart.current === null) return;
    const delta = e.changedTouches[0].clientX - touchStart.current;
    touchStart.current = null;
    if (Math.abs(delta) > 40) {
      delta < 0 ? nextImage() : previousImage();
    }
  }

  function handleKeyDown(e) {
    if (totalImages < 2) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      previousImage();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      nextImage();
    } else if (e.key === "Home") {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActiveIndex(totalImages - 1);
    }
  }

  function handleImageError(src) {
    setFailedUrls((prev) => {
      if (prev.has(src)) return prev;
      const next = new Set(prev);
      next.add(src);
      return next;
    });
  }

  return (
    <div
      className={`pc2-slider ${totalImages > 1 ? "has-controls" : ""} ${topAction ? "has-action" : ""} ${className}`.trim()}
      role="region"
      aria-roledescription="carousel"
      aria-label={`${alt} gallery`}
      tabIndex={totalImages > 1 ? 0 : undefined}
      onKeyDown={handleKeyDown}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {totalImages > 0 ? (
        <div
          className="pc2-slider-track"
          style={{ transform: `translate3d(-${activeIndex * 100}%, 0, 0)` }}
        >
          {validImages.map((src, index) => (
            <img
              key={src}
              src={src}
              alt={`${alt} view ${index + 1} of ${totalImages}`}
              loading={index === 0 ? "eager" : "lazy"}
              decoding="async"
              draggable="false"
              onError={() => handleImageError(src)}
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

      {totalImages > 1 && (
        <>
          <span className="pc2-counter" aria-hidden="true">
            {activeIndex + 1} / {totalImages}
          </span>

          <button
            type="button"
            className="pc2-nav-btn pc2-prev"
            onClick={previousImage}
            aria-label="Previous photo"
          >
            <Icon name="left" size={16} />
          </button>

          <button
            type="button"
            className="pc2-nav-btn pc2-next"
            onClick={nextImage}
            aria-label="Next photo"
          >
            <Icon name="right" size={16} />
          </button>

          <div className="pc2-progress-bars" role="group" aria-label="Choose photo">
            {validImages.map((_, index) => (
              <button
                key={index}
                type="button"
                className={`pc2-bar ${activeIndex === index ? "active" : ""}`}
                onClick={() => setActiveIndex(index)}
                aria-label={`Photo ${index + 1} of ${totalImages}`}
                aria-current={activeIndex === index ? "true" : undefined}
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

/* ==================== Spec Row Helper ==================== */

function SpecRow({ label, value, copyKey, copiedKey, onCopy, badgeTone }) {
  if (isEmpty(value)) return null;
  const formatted = displayValue(value);
  if (formatted === "Not available") return null;

  return (
    <div className="pc2-spec-row">
      <dt>{label}</dt>
      <dd>
        {badgeTone ? (
          <span className={`pc2-tone-pill pc2-tone-${badgeTone}`}>{formatted}</span>
        ) : (
          <span>{formatted}</span>
        )}
        {onCopy && (
          <button
            type="button"
            className="pc2-copy-btn"
            onClick={() => onCopy(copyKey, formatted)}
            aria-label={`Copy ${label.toLowerCase()}`}
          >
            <Icon name={copiedKey === copyKey ? "check" : "copy"} size={13} />
          </button>
        )}
      </dd>
    </div>
  );
}

/* ==================== Card Front: Clean Overview ==================== */

export function PropertyOverview({ property, onViewDetails }) {
  const { name, segment, landAreaSqft, numberOfUnits, totalFloors, assets, rtbEnabled } =
    property;

  const images = useMemo(
    () => getProjectImages(assets, property.images),
    [assets, property.images]
  );
  const location = getLocation(property);
  const chips = getChips(property);
  const heroBadge = rtbEnabled ? "Ready to Buy" : null;

  const metrics = [
    { label: "Segment", value: displayValue(segment), icon: "layers" },
    { label: "Land Area", value: getLandArea(landAreaSqft) || "Not available", icon: "area" },
    ...(formatNumber(numberOfUnits)
      ? [{ label: "Total Units", value: formatNumber(numberOfUnits), icon: "building" }]
      : []),
    ...(formatNumber(totalFloors)
      ? [{ label: "Floors", value: formatNumber(totalFloors), icon: "layers" }]
      : []),
  ].slice(0, 4);

  return (
    <section className="pc2-page">
      <div className="pc2-scroll-area">
        <div className="pc2-hero-pad">
          <ImageSlider
            images={images}
            alt={name || "Property"}
            badge={heroBadge}
            topAction={<FavouriteButton property={property} />}
          />
        </div>

        <div className="pc2-overview-content">
          {chips.length > 0 && (
            <div className="pc2-eyebrow-row">
              {chips.map((chip) => (
                <span key={chip} className="pc2-tag">
                  {chip}
                </span>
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
            <Icon name="right" size={16} />
          </button>
        </div>
      )}
    </section>
  );
}

/* ==================== Builder Section (Embedded in View Details) ==================== */

export function BuilderDetails({ property }) {
  const builder = property?.builder;
  const { copiedKey, copy } = useCopyFeedback();

  if (!builder) return null;

  const completedRaw = parseNumeric(getBuilderValue(builder, "completedProjects", "completed"));
  const ongoingRaw = parseNumeric(getBuilderValue(builder, "ongoingProjects", "ongoing"));
  const totalRaw = parseNumeric(builder.totalProjects);

  const ratioBase =
    totalRaw && totalRaw > 0
      ? totalRaw
      : (completedRaw || 0) + (ongoingRaw || 0);

  const completedPct =
    ratioBase > 0 && completedRaw > 0
      ? Math.min(100, Math.round((completedRaw / ratioBase) * 100))
      : 0;
  const ongoingPct =
    ratioBase > 0 && ongoingRaw > 0
      ? Math.min(100 - completedPct, Math.round((ongoingRaw / ratioBase) * 100))
      : 0;

  const phone = sanitizePhone(builder.phone);
  const email = sanitizeEmail(builder.email);
  const logoUrl = sanitizeUrl(builder.logo ?? builder.image);

  const cityList = Array.isArray(builder.citiesAvailable)
    ? builder.citiesAvailable.filter(Boolean)
    : typeof builder.citiesAvailable === "string"
      ? builder.citiesAvailable.split(",").map((c) => c.trim()).filter(Boolean)
      : [];

  return (
    <div className="pc2-block pc2-builder-block">
      <h3 className="pc2-block-title">Developer & Builder</h3>

      <div className="pc2-builder-hero">
        <div className="pc2-builder-mark" aria-hidden="true">
          {logoUrl ? (
            <img src={logoUrl} alt="" />
          ) : (
            (builder.name || "D").trim().charAt(0).toUpperCase()
          )}
        </div>
        <div className="pc2-builder-id">
          <span className="pc2-builder-role">{builder.status || "Developed by"}</span>
          <h4>{builder.name || "Developer"}</h4>
        </div>
      </div>

      <div className="pc2-portfolio-card">
        <div className="pc2-portfolio-metrics">
          <div>
            <span>Completed</span>
            <strong>{formatNumber(completedRaw) ?? "—"}</strong>
          </div>
          <div>
            <span>Ongoing</span>
            <strong>{formatNumber(ongoingRaw) ?? "—"}</strong>
          </div>
          <div>
            <span>Total Projects</span>
            <strong className="pc2-accent-num">
              {formatNumber(totalRaw ?? (ratioBase > 0 ? ratioBase : null)) ?? "—"}
            </strong>
          </div>
        </div>

        {ratioBase > 0 && (
          <div className="pc2-ratio-track" aria-hidden="true">
            <div className="pc2-ratio-done" style={{ width: `${completedPct}%` }} />
            <div className="pc2-ratio-live" style={{ width: `${ongoingPct}%` }} />
          </div>
        )}
      </div>

      {builder.description && <p className="pc2-prose pc2-builder-desc">{builder.description}</p>}

      {cityList.length > 0 && (
        <div className="pc2-city-pills">
          {cityList.map((city) => (
            <span key={city} className="pc2-city-pill">
              {city}
            </span>
          ))}
        </div>
      )}

      {(email || phone || builder.corporateAddress) && (
        <dl className="pc2-spec-sheet pc2-builder-specs">
          <SpecRow
            label="Email"
            value={email?.display}
            copyKey="builder-email"
            copiedKey={copiedKey}
            onCopy={copy}
          />
          <SpecRow
            label="Phone"
            value={phone?.display}
            copyKey="builder-phone"
            copiedKey={copiedKey}
            onCopy={copy}
          />
          <SpecRow
            label="Corporate Office"
            value={builder.corporateAddress}
            copyKey="builder-hq"
            copiedKey={copiedKey}
            onCopy={copy}
          />
        </dl>
      )}

      {(phone || email) && (
        <div className="pc2-contact-row">
          {phone && (
            <a href={phone.href} className="pc2-primary-btn">
              <Icon name="phone" size={15} />
              <span>Call Builder</span>
            </a>
          )}
          {email && (
            <a href={email.href} className="pc2-secondary-btn">
              <Icon name="mail" size={15} />
              <span>Email Builder</span>
            </a>
          )}
        </div>
      )}
    </div>
  );
}

/* ==================== View Details Page (Full Project Dossier) ==================== */

export function PropertyDetails({ property, onBack }) {
  const {
    name,
    description,
    projectType,
    status,
    projectStatus,
    segment,
    totalFloors,
    numberOfUnits,
    landAreaSqft,
    constructionType,
    developerCategory,
    address,
    location,
    rtbEnabled,
    assets = [],
  } = property;

  const { copiedKey, copy } = useCopyFeedback();

  const images = useMemo(
    () => getProjectImages(assets, property.images),
    [assets, property.images]
  );
  const brochures = useMemo(() => getBrochureAssets(assets), [assets]);
  const extraFields = useMemo(() => getExtraApiFields(property), [property]);

  const place = getLocation(property);
  const mapData = getMapData(location, address || place);
  const chips = getChips(property);

  const keyHighlights = [
    { label: "Total Floors", value: formatNumber(totalFloors) },
    { label: "Total Units", value: formatNumber(numberOfUnits) },
    { label: "Land Area", value: getLandArea(landAreaSqft) },
    { label: "Segment", value: isEmpty(segment) ? null : displayValue(segment) },
  ].filter((item) => item.value);

  return (
    <section className="pc2-page">
      {onBack && (
        <header className="pc2-details-topbar">
          <button
            type="button"
            className="pc2-back-btn"
            onClick={onBack}
            aria-label="Back to card overview"
          >
            <Icon name="left" size={16} />
            <span>Back</span>
          </button>
          <span className="pc2-topbar-title">{name || "Project Details"}</span>
          <FavouriteButton property={property} variant="inline" />
        </header>
      )}

      <div className="pc2-scroll-area">
        <ImageSlider
          images={images}
          alt={name || "Property"}
          className="pc2-slider-compact"
          badge={rtbEnabled ? "Ready to Buy" : null}
        />

        <div className="pc2-section-body">
          {chips.length > 0 && (
            <div className="pc2-eyebrow-row">
              {chips.map((chip) => (
                <span key={chip} className="pc2-tag">
                  {chip}
                </span>
              ))}
            </div>
          )}

          <h2 className="pc2-title">{name || "Untitled Property"}</h2>
          <p className="pc2-price-inline">{getPriceRange(property)}</p>

          {place && (
            <p className="pc2-location">
              <Icon name="pin" size={14} />
              <span>{place}</span>
            </p>
          )}

          {/* Primary Actions: Download Brochure & Google Maps */}
          {(brochures.length > 0 || mapData) && (
            <div className="pc2-action-strip">
              {brochures.map((doc) => (
                <a
                  key={doc.url}
                  href={doc.url}
                  download
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pc2-primary-btn pc2-action-btn"
                >
                  <Icon name="download" size={15} />
                  <span>{doc.label}</span>
                </a>
              ))}

              {mapData && (
                <a
                  href={mapData.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pc2-secondary-btn pc2-action-btn"
                >
                  <Icon name="map" size={15} />
                  <span>Google Maps</span>
                </a>
              )}
            </div>
          )}

          {/* Key Highlights Grid */}
          {keyHighlights.length > 0 && (
            <div className="pc2-quick-stats">
              {keyHighlights.map((stat) => (
                <div key={stat.label} className="pc2-quick-stat">
                  <span>{stat.label}</span>
                  <strong>{stat.value}</strong>
                </div>
              ))}
            </div>
          )}

          {/* About Project */}
          {description && (
            <div className="pc2-block">
              <h3 className="pc2-block-title">About the Project</h3>
              <p className="pc2-prose">{description}</p>
            </div>
          )}

          {/* Full Project Information from API */}
          <div className="pc2-block">
            <h3 className="pc2-block-title">Complete Project Information</h3>
            <dl className="pc2-spec-sheet">
              <SpecRow label="Project Type" value={projectType} />
              <SpecRow label="Segment" value={segment} />
              <SpecRow label="Status" value={status} />
              <SpecRow label="Project Status" value={projectStatus} />
              <SpecRow label="Total Floors" value={formatNumber(totalFloors)} />
              <SpecRow label="Total Units" value={formatNumber(numberOfUnits)} />
              <SpecRow label="Land Area" value={getLandArea(landAreaSqft)} />
              <SpecRow label="Construction Type" value={constructionType} />
              <SpecRow label="Developer Category" value={developerCategory} />
              <SpecRow label="Locality" value={property.locality} />
              <SpecRow label="Sub-Locality" value={property.subLocality} />
              <SpecRow label="City" value={property.city} />
              <SpecRow
                label="Ready to Buy"
                value={rtbEnabled === undefined ? null : rtbEnabled ? "Enabled" : "Not enabled"}
                badgeTone={rtbEnabled === undefined ? null : rtbEnabled ? "success" : "muted"}
              />
              <SpecRow
                label="Address"
                value={address}
                copyKey="address"
                copiedKey={copiedKey}
                onCopy={copy}
              />
              {extraFields.scalars.map((field) => (
                <SpecRow key={field.key} label={field.label} value={field.value} />
              ))}
            </dl>
          </div>

          {/* Dynamic Array Groups from API (e.g. Amenities, Configurations) */}
          {extraFields.tagGroups.map((group) => (
            <div key={group.key} className="pc2-block">
              <h3 className="pc2-block-title">{group.label}</h3>
              <div className="pc2-city-pills">
                {group.items.map((item) => (
                  <span key={item} className="pc2-city-pill">
                    {item}
                  </span>
                ))}
              </div>
            </div>
          ))}

          {/* Embedded Google Map + Directions */}
          {mapData && (
            <div className="pc2-block">
              <div className="pc2-map-header">
                <h3 className="pc2-block-title">Location on Google Maps</h3>
                <a
                  href={mapData.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pc2-map-link"
                >
                  <span>Open in Maps</span>
                  <Icon name="arrowUpRight" size={13} />
                </a>
              </div>

              <div className="pc2-map-frame">
                <iframe
                  title={`${name || "Property"} location on Google Maps`}
                  src={mapData.embedUrl}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  allowFullScreen
                />
              </div>

              {(address || mapData.coordsLabel) && (
                <p className="pc2-map-caption">
                  {address || place}
                  {mapData.coordsLabel ? ` · ${mapData.coordsLabel}` : ""}
                </p>
              )}
            </div>
          )}

          {/* Builder Information */}
          <BuilderDetails property={property} />
        </div>
      </div>
    </section>
  );
}

/* ==================== Main Property Card ==================== */

export default function PropertyCard({
  property,
  className = "",
  defaultPage = "overview",
}) {
  const [showDetails, setShowDetails] = useState(defaultPage === "details");
  const [mounted, setMounted] = useState(false);

  // "details" as defaultPage keeps the old inline behaviour (no full-screen overlay)
  const inline = defaultPage === "details";

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setShowDetails(defaultPage === "details");
  }, [property?.id, property?._id, property?.name, defaultPage]);

  // Full-screen mode: lock page scroll and close with Escape
  useEffect(() => {
    if (inline || !showDetails) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e) => {
      if (e.key === "Escape") setShowDetails(false);
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [inline, showDetails]);

  if (!property) return null;

  if (inline) {
    return (
      <article
        className={`property-card ${className}`.trim()}
        aria-label={property.name || "Property card"}
      >
        <div className="pc2-stage">
          {showDetails ? (
            <PropertyDetails
              property={property}
              onBack={() => setShowDetails(false)}
            />
          ) : (
            <PropertyOverview
              property={property}
              onViewDetails={() => setShowDetails(true)}
            />
          )}
        </div>
      </article>
    );
  }

  return (
    <>
      <article
        className={`property-card pc2-split ${className}`.trim()}
        aria-label={property.name || "Property card"}
      >
        <div className="pc2-stage">
          <PropertyOverview
            property={property}
            onViewDetails={() => setShowDetails(true)}
          />
        </div>
      </article>

      {showDetails &&
        mounted &&
        createPortal(
          <div className="pc2-overlay">
            <article
              className="property-card pc2-card-full"
              role="dialog"
              aria-modal="true"
              aria-label={`${property.name || "Property"} details`}
            >
              <div className="pc2-stage">
                <PropertyDetails
                  property={property}
                  onBack={() => setShowDetails(false)}
                />
              </div>
            </article>
          </div>,
          document.body
        )}
    </>
  );
}