import api from "../lib/axios";
import apiBaseUrl from "../lib/apiBaseUrl";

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