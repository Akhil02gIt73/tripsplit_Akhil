import type { RouteStop, TravelMode } from "./types";

export interface CityGuide {
  name: string;
  lat: number;
  lng: number;
  tagline: string;
  mustVisit: string[];
  localFood: string[];
  bestTip: string;
}

/**
 * Built-in curated destination guide & coordinate lookup for popular Indian & global
 * group-trip destinations. Ensures interactive maps and smart stop suggestions work
 * 100% reliably even offline or without external API keys (Spec Section 7 & 9.8).
 */
export const CITY_DIRECTORY: Record<string, CityGuide> = {
  delhi: {
    name: "Delhi",
    lat: 28.6139,
    lng: 77.209,
    tagline: "Historic capital & starting hub",
    mustVisit: ["India Gate", "Humayun's Tomb", "Hauz Khas Village", "Qutub Minar"],
    localFood: ["Chandni Chowk Parathas", "Chole Bhature", "Dilli Chaat", "Butter Chicken"],
    bestTip: "Book early morning Shatabdi trains from New Delhi (NDLS) to skip highway traffic.",
  },
  jaipur: {
    name: "Jaipur",
    lat: 26.9124,
    lng: 75.7873,
    tagline: "The Pink City of forts & royal palaces",
    mustVisit: ["Amber Fort", "Hawa Mahal", "Nahargarh Sunset Point", "City Palace"],
    localFood: ["Dal Baati Churma", "Pyaaz Kachori (Rawat)", "Lassiwala Lassi", "Ghewar"],
    bestTip: "Buy the composite ASI ticket to cover Amber Fort, Nahargarh, and Jantar Mantar.",
  },
  ajmer: {
    name: "Ajmer",
    lat: 26.4499,
    lng: 74.6399,
    tagline: "Sufi heritage & tranquil Ana Sagar Lake",
    mustVisit: ["Ajmer Sharif Dargah", "Ana Sagar Lake", "Adhai Din Ka Jhonpra", "Taragarh Fort"],
    localFood: ["Kadhi Kachori", "Sohan Halwa", "Mango Rabri", "Mawa Kachori"],
    bestTip: "Only 30 minutes from Pushkar via Nag Pahar ghat road — ideal midpoint stop.",
  },
  pushkar: {
    name: "Pushkar",
    lat: 26.4897,
    lng: 74.5511,
    tagline: "Sacred lake town, ghats & bohemian cafes",
    mustVisit: ["Pushkar Lake Ghats", "Brahma Temple", "Savitri Temple Ropeway", "Pushkar Bazaar"],
    localFood: ["Malpua", "Falafel Wraps", "Dal Baati", "Rose Lassi"],
    bestTip: "Rent scooters for the day to explore desert outskirts and Savitri hill easily.",
  },
  udaipur: {
    name: "Udaipur",
    lat: 24.5854,
    lng: 73.7125,
    tagline: "City of Lakes & sunset rooftop dining",
    mustVisit: ["City Palace", "Lake Pichola Boat Ride", "Ambrai Ghat", "Sajjangarh Monsoon Palace"],
    localFood: ["Laal Maas", "Mirchi Vada", "Kachori at JMB", "Lakeside Rajasthani Thali"],
    bestTip: "Schedule the Lake Pichola boat ride at 4:30 PM for golden-hour views of Jag Mandir.",
  },
  jodhpur: {
    name: "Jodhpur",
    lat: 26.2389,
    lng: 73.0243,
    tagline: "The Blue City beneath Mehrangarh Fort",
    mustVisit: ["Mehrangarh Fort", "Jaswant Thada", "Clock Tower Market", "Toorji Ka Jhalra"],
    localFood: ["Makhaniya Lassi", "Mirchi Bada", "Mawa Kachori", "Shahi Samosa"],
    bestTip: "Walk through the blue lanes of Navchokiya early morning before the afternoon sun.",
  },
  jaisalmer: {
    name: "Jaisalmer",
    lat: 26.9157,
    lng: 70.9083,
    tagline: "Golden sandstone fort & Thar Desert dunes",
    mustVisit: ["Jaisalmer Living Fort", "Sam Sand Dunes", "Patwon Ki Haveli", "Gadisar Lake"],
    localFood: ["Ker Sangri", "Ghotua Ladoo", "Bhang Lassi", "Rajasthani Kadhi"],
    bestTip: "Book a desert camp package upfront as a fixed cost for the whole group.",
  },
  goa: {
    name: "Goa",
    lat: 15.2993,
    lng: 74.124,
    tagline: "Beaches, shacks & coastal scooter rides",
    mustVisit: ["Chapora Fort", "Fontainhas Latin Quarter", "Palolem Beach", "Dudhsagar Falls"],
    localFood: ["Goan Fish Curry", "Bebinca", "Prawn Balchao", "Chorizo Pav"],
    bestTip: "Rent scooters as a group near Calangute/Anjuna and split fuel & rental upfront.",
  },
  mumbai: {
    name: "Mumbai",
    lat: 19.076,
    lng: 72.8777,
    tagline: "Coastal metropolis & street food heaven",
    mustVisit: ["Marine Drive", "Gateway of India", "Colaba Causeway", "Bandra Bandstand"],
    localFood: ["Vada Pav", "Pav Bhaji", "Bun Maska & Irani Chai", "Bombay Sandwich"],
    bestTip: "Use local trains or metro during peak hours to avoid highway delays.",
  },
  bengaluru: {
    name: "Bengaluru",
    lat: 12.9716,
    lng: 77.5946,
    tagline: "Garden City, breweries & weekend gateway",
    mustVisit: ["Cubbon Park", "Lalbagh", "Indiranagar Cafes", "Church Street"],
    localFood: ["Benne Masala Dosa", "Filter Coffee", "Bisi Bele Bath", "Idli Vada"],
    bestTip: "Great launch point for Coorg, Chikmagalur, and Mysuru road trips.",
  },
  manali: {
    name: "Manali",
    lat: 32.2432,
    lng: 77.1892,
    tagline: "Himalayan valley of pine forests & snow passes",
    mustVisit: ["Solang Valley", "Old Manali", "Atal Tunnel", "Hadimba Temple"],
    localFood: ["Siddu", "Trout Fish", "Tibetan Thukpa", "Apple Cider"],
    bestTip: "Carry warm layers and confirm cab permits for Rohtang/Sissu in advance.",
  },
  shimla: {
    name: "Shimla",
    lat: 31.1048,
    lng: 77.1734,
    tagline: "Heritage hill station & toy train charm",
    mustVisit: ["The Ridge", "Mall Road", "Jakhoo Temple", "Kufri"],
    localFood: ["Chana Madra", "Babru", "Sidu", "Hot Momos"],
    bestTip: "The Kalka–Shimla heritage toy train offers unforgettable mountain views.",
  },
  rishikesh: {
    name: "Rishikesh",
    lat: 30.0869,
    lng: 78.2676,
    tagline: "Rafting capital & Ganga Aarti evenings",
    mustVisit: ["Laxman Jhula", "Triveni Ghat Aarti", "Beatles Ashram", "Neer Garh Waterfall"],
    localFood: ["Aloo Puri", "Ayurvedic Thali", "Riverside Cafe Bowls", "Ginger Lemon Honey Tea"],
    bestTip: "Book 16km white-water rafting slots as a group for better per-person pricing.",
  },
  patna: {
    name: "Patna",
    lat: 25.5941,
    lng: 85.1376,
    tagline: "Ancient Pataliputra & Ganga riverfront",
    mustVisit: ["Golghar", "Bihar Museum", "Sabhyata Dwar", "Takht Sri Patna Sahib"],
    localFood: ["Litti Chokha", "Khaja", "Thekua", "Sattu Paratha"],
    bestTip: "Pair with Bodh Gaya and Rajgir for an enriching heritage circuit.",
  },
  varanasi: {
    name: "Varanasi",
    lat: 25.3176,
    lng: 82.9739,
    tagline: "Timeless ghats & sunrise boat rides",
    mustVisit: ["Dashashwamedh Ghat", "Assi Ghat Sunrise", "Kashi Vishwanath Corridor", "Sarnath"],
    localFood: ["Banarasi Paan", "Malaiyyo", "Kachori Sabzi", "Tamatar Chaat"],
    bestTip: "Book a morning wooden boat from Assi Ghat for peaceful sunrise views.",
  },
  agra: {
    name: "Agra",
    lat: 27.1767,
    lng: 78.0081,
    tagline: "Home of the Taj Mahal & Mughal forts",
    mustVisit: ["Taj Mahal", "Agra Fort", "Mehtab Bagh", "Fatehpur Sikri"],
    localFood: ["Agra Petha", "Bedai & Jalebi", "Mughlai Kebabs", "Dalmoth"],
    bestTip: "Visit the Taj Mahal at sunrise (note: closed on Fridays).",
  },
  kolkata: {
    name: "Kolkata",
    lat: 22.5726,
    lng: 88.3639,
    tagline: "City of Joy, trams & culinary icons",
    mustVisit: ["Victoria Memorial", "Howrah Bridge", "Park Street", "Prinsep Ghat"],
    localFood: ["Kathi Rolls", "Phuchka", "Kosha Mangsho", "Mishti Doi & Rosogolla"],
    bestTip: "Explore North Kolkata heritage walks early morning before brunch.",
  },
  paris: {
    name: "Paris",
    lat: 48.8566,
    lng: 2.3522,
    tagline: "Art, boulevards & Seine riverside cafes",
    mustVisit: ["Eiffel Tower", "Louvre Museum", "Montmartre", "Le Marais"],
    localFood: ["Croissants", "Crêpes", "Steak Frites", "Macarons"],
    bestTip: "Get a Navigo Easy transit pass for effortless group metro rides.",
  },
  tokyo: {
    name: "Tokyo",
    lat: 35.6762,
    lng: 139.6503,
    tagline: "Neon skylines, shrines & ramen alleys",
    mustVisit: ["Shibuya Crossing", "Senso-ji Temple", "Shinjuku Omoide Yokocho", "TeamLab"],
    localFood: ["Tonkotsu Ramen", "Tsukiji Sushi", "Matcha Parfait", "Izakaya Yakitori"],
    bestTip: "Load Suica/PASMO cards on phones for instant metro & convenience store splits.",
  },
};

export function lookupCityGuide(cityName: string): CityGuide | null {
  const key = cityName.trim().toLowerCase();
  if (!key) return null;
  if (CITY_DIRECTORY[key]) return CITY_DIRECTORY[key];

  // Partial match (e.g. "New Delhi" -> "delhi", "Jaipur, RJ" -> "jaipur")
  for (const [k, guide] of Object.entries(CITY_DIRECTORY)) {
    if (key.includes(k) || k.includes(key)) {
      return guide;
    }
  }
  return null;
}

/**
 * Haversine great-circle distance in km, multiplied by a road/rail detour factor.
 */
export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

const MODE_SPEED_KMH: Record<TravelMode, number> = {
  car: 58,
  bus: 46,
  train: 70,
  flight: 620,
  bike: 44,
  walking: 4.5,
};

const MODE_OVERHEAD_MIN: Record<TravelMode, number> = {
  car: 10,
  bus: 20,
  train: 25,
  flight: 95,
  bike: 5,
  walking: 0,
};

export function estimateLegMetrics(
  from: RouteStop,
  to: RouteStop,
  mode: TravelMode
): { distanceKm?: number; estimatedDuration?: string } {
  const fromGuide = lookupCityGuide(from.name);
  const toGuide = lookupCityGuide(to.name);
  const lat1 = from.lat ?? fromGuide?.lat;
  const lng1 = from.lng ?? fromGuide?.lng;
  const lat2 = to.lat ?? toGuide?.lat;
  const lng2 = to.lng ?? toGuide?.lng;

  if (
    lat1 === undefined ||
    lng1 === undefined ||
    lat2 === undefined ||
    lng2 === undefined
  ) {
    return {};
  }

  const straightKm = haversineKm(lat1, lng1, lat2, lng2);
  const detourFactor = mode === "flight" ? 1.05 : 1.18;
  const distanceKm = Math.max(1, Math.round(straightKm * detourFactor));
  const speed = MODE_SPEED_KMH[mode] ?? 55;
  const overhead = MODE_OVERHEAD_MIN[mode] ?? 10;
  const totalMinutes = Math.round((distanceKm / speed) * 60 + overhead);

  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  const estimatedDuration =
    hours > 0 ? `${hours}h ${mins > 0 ? `${mins}m` : ""}`.trim() : `${mins}m`;

  return { distanceKm, estimatedDuration };
}

export function getStopSuggestions(stopName: string): {
  tagline: string;
  mustVisit: string[];
  localFood: string[];
  bestTip: string;
  source: "curated" | "fallback";
} {
  const guide = lookupCityGuide(stopName);
  if (guide) {
    return {
      tagline: guide.tagline,
      mustVisit: guide.mustVisit,
      localFood: guide.localFood,
      bestTip: guide.bestTip,
      source: "curated",
    };
  }
  return {
    tagline: `Group stop in ${stopName}`,
    mustVisit: [
      `${stopName} Old Town & Local Market`,
      `${stopName} Scenic Viewpoint`,
      `Popular Cultural Landmark`,
    ],
    localFood: [
      `Regional specialty thali / platter`,
      `Top-rated local street food stall`,
      `Evening group cafe hangout`,
    ],
    bestTip: `Log shared transport & accommodation as upfront fixed costs before arriving in ${stopName}.`,
    source: "fallback",
  };
}
