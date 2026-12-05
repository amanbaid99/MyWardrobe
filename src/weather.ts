/*
 * Optional local temperature for perfume suggestions. Only runs after the
 * owner taps "Use my weather"; the browser asks for location permission.
 * Coordinates are rounded to about 10 km before they leave the device and
 * are sent only to Open-Meteo (no key, no account). The reading is cached
 * on this device for an hour.
 */
const KEY = "wardrobe-weather-v1";
const HOUR = 60 * 60 * 1000;

type Cached = { tempC: number; at: number };

function read(): { optedIn: boolean; cached?: Cached } {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return { optedIn: false };
    const v = JSON.parse(raw);
    return { optedIn: true, cached: typeof v?.tempC === "number" ? v : undefined };
  } catch {
    return { optedIn: false };
  }
}
function write(v: Partial<Cached>) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    /* private mode: just skip caching */
  }
}

export function weatherOptedIn() {
  return read().optedIn;
}
export function cachedTemp(): number | null {
  const { cached } = read();
  return cached && Date.now() - cached.at < HOUR ? cached.tempC : null;
}
export function forgetWeather() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

function position(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) return reject(new Error("Location isn't available on this device."));
    navigator.geolocation.getCurrentPosition(resolve, () => reject(new Error("Location permission was not given.")), {
      maximumAge: 6 * HOUR,
      timeout: 10000,
    });
  });
}

/** Current temperature in °C, from cache when fresh. */
export async function fetchTemp(): Promise<number> {
  const fresh = cachedTemp();
  if (fresh !== null) return fresh;
  const { coords } = await position();
  const lat = coords.latitude.toFixed(1);
  const lon = coords.longitude.toFixed(1);
  const res = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m`,
  );
  if (!res.ok) throw new Error("Couldn't get the weather right now.");
  const data = await res.json();
  const tempC = Number(data?.current?.temperature_2m);
  if (!Number.isFinite(tempC)) throw new Error("Couldn't read the weather.");
  write({ tempC, at: Date.now() });
  return tempC;
}
