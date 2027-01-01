import api from "../lib/axios";
import apiBaseUrl from "../lib/apiBaseUrl";
import { UUID } from "crypto";

export const getPopularProjects = async () => {
  if (!apiBaseUrl) {
    throw new Error("NEXT_PUBLIC_API_BASE_URL is missing");
  }

  const response = await api.get("/api/projects/popular", {
    params: {
      "query[latitude]": 12.97,
      "query[longitude]": 77.59,
      "query[radius]": 50000,
      "pagination[page]": 1,
      "pagination[perPage]": 10,
    },
  });

  return response.data;
};

export const getFeaturedProjects = async () => {
  if (!apiBaseUrl) {
    throw new Error("NEXT_PUBLIC_API_BASE_URL is missing");
  }

  const response = await api.post(
    "/api/projects/featured",
    {
      query: {
        latitude: 12.97,
        longitude: 77.59,
        radius: 50000,
        projectType: "",
      },
      pagination: {
        page: 1,
        perPage: 10,
      },
    }
  );

  return response.data;
};
export const setFavouriteProject = async (projectId: string | number) => {
  if (!apiBaseUrl) {
    throw new Error("NEXT_PUBLIC_API_BASE_URL is missing");
  }

  const response = await api.post(
    "/api/projects/favourites",
    { propertyId: projectId }
  );

  return response.data;
};
export const getFavouriteProjects = async (page = 1, perPage = 10) => {
  if (!apiBaseUrl) {
    throw new Error("NEXT_PUBLIC_API_BASE_URL is missing");
  }

  const response = await api.get("/api/projects/favourites", {
    params: {
      "pagination[page]": page,
      "pagination[perPage]": perPage,
    },
  });

  return response.data;
};


export const removeFavouriteProject = async (projectId: string | number) => {
   if (!apiBaseUrl) {
    throw new Error("NEXT_PUBLIC_API_BASE_URL is missing");
  }

  const response = await api.delete(`/api/projects/favourites/${projectId}`);

  return response.data;
};


// Keeps autocomplete for known values, but still accepts any other string
type Suggest<T extends string> = T | (string & {});

export interface AdvancedSearchPayload {
  query?: string;
  latitude?: number;
  longitude?: number;
  radius?: number;
  projectType?: string;
  developerCategory?: string;
  constructionType?: string;
  segment?: string;
  status?: string;
  minPrice?: number;
  maxPrice?: number;
}

export const AdvancedSearch = async (payload: AdvancedSearchPayload) => {
  if (!apiBaseUrl) {
    throw new Error("NEXT_PUBLIC_API_BASE_URL is missing");
  }

  const response = await api.post("/api/projects/search/advanced", payload);
  return response.data;
};
export interface item {
  id:UUID;
}
 export const amenties = async (id: string) => {
  if (!apiBaseUrl) {
    throw new Error("NEXT_PUBLIC_API_BASE_URL is missing");
  }
  const response = await api.get(`/api/projects/${encodeURIComponent(id)}`);
  return response.data;
};

export interface NearbySearchPayload {
  query?: string;
  latitude?: number;
  longitude?: number;
  radius?: number;
}
export const NearByProject=async (payload: NearbySearchPayload) => {
  if (!apiBaseUrl) {
    throw new Error("NEXT_PUBLIC_API_BASE_URL is missing");
  } 
  const response=await api.post("/api/projects/nearby", payload);
  return response.data;
};
async function getPlaceName(latitude: number, longitude: number) {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`
  );
  if (!res.ok) return "Current location";

  const a = (await res.json()).address ?? {};
  const area = a.suburb || a.neighbourhood || a.village || a.town;
  const city = a.city || a.state_district;

  return [area, city].filter(Boolean).join(", ") || "Current location";
}