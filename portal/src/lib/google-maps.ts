declare global {
  interface Window {
    google?: any;
    __googleMapsCallback?: () => void;
    gm_authFailure?: () => void;
  }
}

export const GOOGLE_MAPS_KEY: string = import.meta.env.VITE_GOOGLE_MAPS_KEY?.trim() || "";

let googleMapsPromise: Promise<void> | null = null;
let authError: Error | null = null;
const authFailureListeners = new Set<(error: Error) => void>();

export function onGoogleMapsAuthFailure(listener: (error: Error) => void) {
  authFailureListeners.add(listener);
  return () => { authFailureListeners.delete(listener); };
}

export function loadGoogleMapsScript(apiKey: string = GOOGLE_MAPS_KEY): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (authError) return Promise.reject(authError);
  if (googleMapsPromise) return googleMapsPromise;
  if (window.google?.maps?.Map) return Promise.resolve();

  if (!apiKey) {
    return Promise.reject(new Error("Google Maps is not configured. Set VITE_GOOGLE_MAPS_KEY and rebuild the portal."));
  }

  googleMapsPromise = new Promise<void>((resolve, reject) => {
    const callbackName = "__googleMapsCallback";
    const script = document.createElement("script");
    const params = new URLSearchParams({
      key: apiKey,
      libraries: "places,geometry",
      loading: "async",
      callback: callbackName,
    });
    script.id = "google-maps-js-sdk";
    script.src = `https://maps.googleapis.com/maps/api/js?${params}`;
    script.async = true;

    const fail = (error: Error) => {
      window.clearTimeout(timeout);
      script.remove();
      googleMapsPromise = null;
      reject(error);
    };
    const timeout = window.setTimeout(() => {
      fail(new Error("Google Maps did not finish loading. Check your connection and retry."));
    }, 20000);

    window[callbackName] = () => {
      window.clearTimeout(timeout);
      resolve();
    };
    window.gm_authFailure = () => {
      authError = new Error("Google Maps authentication failed. Check the key's website restrictions, enabled APIs, and billing.");
      fail(authError);
      authFailureListeners.forEach((listener) => listener(authError!));
    };
    script.onerror = () => fail(new Error("The Google Maps script could not be downloaded. Check your connection and retry."));
    document.head.appendChild(script);
  });

  return googleMapsPromise;
}
