import { store } from "@/Redux/store";

/* ==========================================================================
   Mill settings for the browser. Same API and token as lib/axios.ts.
   ========================================================================== */

/** NEXT_PUBLIC_BASE_API = https://api.yoursite.com  (without /api/v1) */
export const API_URL = `${(process.env.NEXT_PUBLIC_BASE_API || "http://localhost:5000").replace(/\/$/, "").replace(/\/api\/v1$/, "")}/api/v1`;

/** token saved by the login page (Redux, kept in localStorage by redux-persist) */
export const getToken = (): string | null => {
  try {
    return store.getState().auth.token;
  } catch {
    return null;
  }
};

/** pictures are shrunk on the phone before saving/uploading */
export const PHOTO_MAX_SIDE = 1600;
export const PHOTO_QUALITY = 0.72;

export const MILL_TIMEZONE = "Africa/Douala";

export const MILL_NAME = process.env.NEXT_PUBLIC_MILL_NAME || "Palm Oil Mill";
