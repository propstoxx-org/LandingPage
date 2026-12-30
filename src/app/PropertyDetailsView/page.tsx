"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import PropertyDetailsView from "../Cards/PropertyDetailsView";
import type { Property } from "../Cards/PropertyCard";
import PropertiesLoading from "../components/PropertiesLoading";

type SavedDetails = {
  property: Property;
  images: string[];
  priceText: string;
  place: string;
};

export default function PropertyDetailsViewPage() {
  const router = useRouter();
  const [details, setDetails] = useState<SavedDetails | null | undefined>(undefined);

  useEffect(() => {
    const saved = sessionStorage.getItem("propertyDetailsView");
    if (!saved) {
      setDetails(null);
      return;
    }

    try {
      const parsed = JSON.parse(saved);
      if (
        parsed?.property &&
        Array.isArray(parsed.images) &&
        typeof parsed.priceText === "string" &&
        typeof parsed.place === "string"
      ) {
        setDetails(parsed);
      } else {
        setDetails(null);
      }
    } catch {
      setDetails(null);
    }
  }, []);

  if (details === undefined) {
    return <main><PropertiesLoading count={15} /></main>;
  }

  if (!details) {
    return <main><p>Property details are unavailable. Open a property and select View Profile first.</p></main>;
  }

  const handleBack = () => {
    const returnPath = sessionStorage.getItem("builderProfileReturnPath");
    sessionStorage.removeItem("builderProfileReturnPath");

    if (returnPath?.startsWith("/") && !returnPath.startsWith("//")) {
      router.push(returnPath);
      return;
    }

    router.back();
  };

  return (
    <PropertyDetailsView
      {...details}
      onBack={handleBack}
    />
  );
}
