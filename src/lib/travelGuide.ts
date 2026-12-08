import type { RouteStop, TravelMode } from "./types";

export interface CityGuide {
  /** Standard English destination name */
  name: string;
  /** Local / regional language name in native script */
  regionalName: string;
  /** State/country language context (e.g. "Rajasthani / Hindi", "Japanese") */
  languageLabel: string;
  /** Domestic (India) vs International destination */
  scope: "domestic" | "international";
  lat: number;
  lng: number;
  tagline: string;
  mustVisit: string[];
  localFood: string[];
  bestTip: string;
}

/**
 * Curated destination directory with regional language names for domestic destinations
 * (according to the state/region's primary language) and bilingual English + regional
 * names for international destinations.
 */
export const CITY_DIRECTORY: Record<string, CityGuide> = {
  // --- Domestic (India) with State / Regional Script Names ------------------
  delhi: {
    name: "Delhi",
    regionalName: "दिल्ली",
    languageLabel: "Hindi",
    scope: "domestic",
    lat: 28.6139,
    lng: 77.209,
    tagline: "Historic capital & starting hub",
    mustVisit: ["India Gate", "Humayun's Tomb", "Hauz Khas Village", "Qutub Minar"],
    localFood: ["Chandni Chowk Parathas", "Chole Bhature", "Dilli Chaat", "Butter Chicken"],
    bestTip: "Book early morning Shatabdi trains from New Delhi (NDLS) to skip highway traffic.",
  },
  jaipur: {
    name: "Jaipur",
    regionalName: "जयपुर",
    languageLabel: "Hindi / Rajasthani",
    scope: "domestic",
    lat: 26.9124,
    lng: 75.7873,
    tagline: "The Pink City of forts & royal palaces",
    mustVisit: ["Amber Fort", "Hawa Mahal", "Nahargarh Sunset Point", "City Palace"],
    localFood: ["Dal Baati Churma", "Pyaaz Kachori (Rawat)", "Lassiwala Lassi", "Ghewar"],
    bestTip: "Buy the composite ASI ticket to cover Amber Fort, Nahargarh, and Jantar Mantar.",
  },
  ajmer: {
    name: "Ajmer",
    regionalName: "अजमेर",
    languageLabel: "Hindi / Rajasthani",
    scope: "domestic",
    lat: 26.4499,
    lng: 74.6399,
    tagline: "Sufi heritage & tranquil Ana Sagar Lake",
    mustVisit: ["Ajmer Sharif Dargah", "Ana Sagar Lake", "Adhai Din Ka Jhonpra", "Taragarh Fort"],
    localFood: ["Kadhi Kachori", "Sohan Halwa", "Mango Rabri", "Mawa Kachori"],
    bestTip: "Only 30 minutes from Pushkar via Nag Pahar ghat road — ideal midpoint stop.",
  },
  pushkar: {
    name: "Pushkar",
    regionalName: "पुष्कर",
    languageLabel: "Hindi / Rajasthani",
    scope: "domestic",
    lat: 26.4897,
    lng: 74.5511,
    tagline: "Sacred lake town, ghats & bohemian cafes",
    mustVisit: ["Pushkar Lake Ghats", "Brahma Temple", "Savitri Temple Ropeway", "Pushkar Bazaar"],
    localFood: ["Malpua", "Falafel Wraps", "Dal Baati", "Rose Lassi"],
    bestTip: "Rent scooters for the day to explore desert outskirts and Savitri hill easily.",
  },
  udaipur: {
    name: "Udaipur",
    regionalName: "उदयपुर",
    languageLabel: "Mewari / Hindi",
    scope: "domestic",
    lat: 24.5854,
    lng: 73.7125,
    tagline: "City of Lakes & sunset rooftop dining",
    mustVisit: ["City Palace", "Lake Pichola Boat Ride", "Ambrai Ghat", "Sajjangarh Monsoon Palace"],
    localFood: ["Laal Maas", "Mirchi Vada", "Kachori at JMB", "Lakeside Rajasthani Thali"],
    bestTip: "Schedule the Lake Pichola boat ride at 4:30 PM for golden-hour views of Jag Mandir.",
  },
  jodhpur: {
    name: "Jodhpur",
    regionalName: "जोधपुर",
    languageLabel: "Marwari / Hindi",
    scope: "domestic",
    lat: 26.2389,
    lng: 73.0243,
    tagline: "The Blue City beneath Mehrangarh Fort",
    mustVisit: ["Mehrangarh Fort", "Jaswant Thada", "Clock Tower Market", "Toorji Ka Jhalra"],
    localFood: ["Makhaniya Lassi", "Mirchi Bada", "Mawa Kachori", "Shahi Samosa"],
    bestTip: "Walk through the blue lanes of Navchokiya early morning before the afternoon sun.",
  },
  jaisalmer: {
    name: "Jaisalmer",
    regionalName: "जैसलमेर",
    languageLabel: "Marwari / Hindi",
    scope: "domestic",
    lat: 26.9157,
    lng: 70.9083,
    tagline: "Golden sandstone fort & Thar Desert dunes",
    mustVisit: ["Jaisalmer Living Fort", "Sam Sand Dunes", "Patwon Ki Haveli", "Gadisar Lake"],
    localFood: ["Ker Sangri", "Ghotua Ladoo", "Bhang Lassi", "Rajasthani Kadhi"],
    bestTip: "Book a desert camp package upfront as a fixed cost for the whole group.",
  },
  goa: {
    name: "Goa",
    regionalName: "गोंय",
    languageLabel: "Konkani",
    scope: "domestic",
    lat: 15.2993,
    lng: 74.124,
    tagline: "Beaches, shacks & coastal scooter rides",
    mustVisit: ["Chapora Fort", "Fontainhas Latin Quarter", "Palolem Beach", "Dudhsagar Falls"],
    localFood: ["Goan Fish Curry", "Bebinca", "Prawn Balchao", "Chorizo Pav"],
    bestTip: "Rent scooters as a group near Calangute/Anjuna and split fuel & rental upfront.",
  },
  mumbai: {
    name: "Mumbai",
    regionalName: "मुंबई",
    languageLabel: "Marathi",
    scope: "domestic",
    lat: 19.076,
    lng: 72.8777,
    tagline: "Coastal metropolis & street food heaven",
    mustVisit: ["Marine Drive", "Gateway of India", "Colaba Causeway", "Bandra Bandstand"],
    localFood: ["Vada Pav", "Pav Bhaji", "Bun Maska & Irani Chai", "Bombay Sandwich"],
    bestTip: "Use local trains or metro during peak hours to avoid highway delays.",
  },
  pune: {
    name: "Pune",
    regionalName: "पुणे",
    languageLabel: "Marathi",
    scope: "domestic",
    lat: 18.5204,
    lng: 73.8567,
    tagline: "Sahyadri gateway, forts & vibrant cafes",
    mustVisit: ["Shaniwar Wada", "Sinhagad Fort", "Aga Khan Palace", "FC Road"],
    localFood: ["Misal Pav", "Bhakarwadi", "Mastani", "Pithla Bhakri"],
    bestTip: "Ideal staging base for Lonavala, Mahabaleshwar, and Konkan road trips.",
  },
  bengaluru: {
    name: "Bengaluru",
    regionalName: "ಬೆಂಗಳೂರು",
    languageLabel: "Kannada",
    scope: "domestic",
    lat: 12.9716,
    lng: 77.5946,
    tagline: "Garden City, breweries & weekend gateway",
    mustVisit: ["Cubbon Park", "Lalbagh", "Indiranagar Cafes", "Church Street"],
    localFood: ["Benne Masala Dosa", "Filter Coffee", "Bisi Bele Bath", "Idli Vada"],
    bestTip: "Great launch point for Coorg, Chikmagalur, and Mysuru road trips.",
  },
  chennai: {
    name: "Chennai",
    regionalName: "சென்னை",
    languageLabel: "Tamil",
    scope: "domestic",
    lat: 13.0827,
    lng: 80.2707,
    tagline: "Coromandel coast, temples & filter coffee",
    mustVisit: ["Marina Beach", "Kapaleeshwarar Temple", "Mylapore", "Mahabalipuram"],
    localFood: ["Pongal & Vada", "Chettinad Curry", "Kothu Parotta", "Filter Kaapi"],
    bestTip: "Drive down East Coast Road (ECR) toward Pondicherry for ocean views.",
  },
  hyderabad: {
    name: "Hyderabad",
    regionalName: "హైదరాబాద్",
    languageLabel: "Telugu",
    scope: "domestic",
    lat: 17.385,
    lng: 78.4867,
    tagline: "City of Pearls, Golconda & legendary biryani",
    mustVisit: ["Charminar", "Golconda Fort", "Hussain Sagar", "Chowmahalla Palace"],
    localFood: ["Hyderabadi Dum Biryani", "Irani Chai & Osmania Biscuit", "Haleem", "Double Ka Meetha"],
    bestTip: "Visit Old City around Charminar in the late afternoon and stay for evening lights.",
  },
  kochi: {
    name: "Kochi",
    regionalName: "കൊച്ചി",
    languageLabel: "Malayalam",
    scope: "domestic",
    lat: 9.9312,
    lng: 76.2673,
    tagline: "Backwaters, spice heritage & Fort Kochi lanes",
    mustVisit: ["Fort Kochi Chinese Nets", "Mattancherry Palace", "Jew Town", "Marine Drive"],
    localFood: ["Appam & Stew", "Kerala Fish Molee", "Puttu & Kadala", "Banana Chips"],
    bestTip: "Take the public water metro ferry between Ernakulam and Fort Kochi.",
  },
  ahmedabad: {
    name: "Ahmedabad",
    regionalName: "અમદાવાદ",
    languageLabel: "Gujarati",
    scope: "domestic",
    lat: 23.0225,
    lng: 72.5714,
    tagline: "UNESCO heritage pols, stepwells & night markets",
    mustVisit: ["Sabarmati Ashram", "Adalaj Stepwell", "Manek Chowk", "Sabarmati Riverfront"],
    localFood: ["Khaman Dhokla", "Fafda Jalebi", "Gujarati Thali", "Dabeli"],
    bestTip: "Manek Chowk turns into a buzzing street food plaza after 9 PM.",
  },
  amritsar: {
    name: "Amritsar",
    regionalName: "ਅੰਮ੍ਰਿਤਸਰ",
    languageLabel: "Punjabi",
    scope: "domestic",
    lat: 31.634,
    lng: 74.8723,
    tagline: "Golden Temple serenity & culinary heart of Punjab",
    mustVisit: ["Harmandir Sahib (Golden Temple)", "Jallianwala Bagh", "Wagah Border", "Partition Museum"],
    localFood: ["Amritsari Kulcha", "Makki di Roti & Sarson da Saag", "Lassi", "Pinni"],
    bestTip: "Visit the Golden Temple both at dawn and illuminated after dusk.",
  },
  manali: {
    name: "Manali",
    regionalName: "मनाली",
    languageLabel: "Hindi / Pahari",
    scope: "domestic",
    lat: 32.2432,
    lng: 77.1892,
    tagline: "Himalayan valley of pine forests & snow passes",
    mustVisit: ["Solang Valley", "Old Manali", "Atal Tunnel", "Hadimba Temple"],
    localFood: ["Siddu", "Trout Fish", "Tibetan Thukpa", "Apple Cider"],
    bestTip: "Carry warm layers and confirm cab permits for Rohtang/Sissu in advance.",
  },
  shimla: {
    name: "Shimla",
    regionalName: "शिमला",
    languageLabel: "Hindi / Pahari",
    scope: "domestic",
    lat: 31.1048,
    lng: 77.1734,
    tagline: "Heritage hill station & toy train charm",
    mustVisit: ["The Ridge", "Mall Road", "Jakhoo Temple", "Kufri"],
    localFood: ["Chana Madra", "Babru", "Siddu", "Hot Momos"],
    bestTip: "The Kalka–Shimla heritage toy train offers unforgettable mountain views.",
  },
  rishikesh: {
    name: "Rishikesh",
    regionalName: "ऋषिकेश",
    languageLabel: "Hindi / Garhwali",
    scope: "domestic",
    lat: 30.0869,
    lng: 78.2676,
    tagline: "Rafting capital & Ganga Aarti evenings",
    mustVisit: ["Laxman Jhula", "Triveni Ghat Aarti", "Beatles Ashram", "Neer Garh Waterfall"],
    localFood: ["Aloo Puri", "Ayurvedic Thali", "Riverside Cafe Bowls", "Ginger Lemon Honey Tea"],
    bestTip: "Book 16km white-water rafting slots as a group for better per-person pricing.",
  },
  patna: {
    name: "Patna",
    regionalName: "पटना",
    languageLabel: "Hindi / Magahi",
    scope: "domestic",
    lat: 25.5941,
    lng: 85.1376,
    tagline: "Ancient Pataliputra & Ganga riverfront",
    mustVisit: ["Golghar", "Bihar Museum", "Sabhyata Dwar", "Takht Sri Patna Sahib"],
    localFood: ["Litti Chokha", "Khaja", "Thekua", "Sattu Paratha"],
    bestTip: "Pair with Bodh Gaya and Rajgir for an enriching heritage circuit.",
  },
  varanasi: {
    name: "Varanasi",
    regionalName: "वाराणसी",
    languageLabel: "Hindi / Bhojpuri",
    scope: "domestic",
    lat: 25.3176,
    lng: 82.9739,
    tagline: "Timeless ghats & sunrise boat rides",
    mustVisit: ["Dashashwamedh Ghat", "Assi Ghat Sunrise", "Kashi Vishwanath Corridor", "Sarnath"],
    localFood: ["Banarasi Paan", "Malaiyyo", "Kachori Sabzi", "Tamatar Chaat"],
    bestTip: "Book a morning wooden boat from Assi Ghat for peaceful sunrise views.",
  },
  agra: {
    name: "Agra",
    regionalName: "आगरा",
    languageLabel: "Hindi / Braj",
    scope: "domestic",
    lat: 27.1767,
    lng: 78.0081,
    tagline: "Home of the Taj Mahal & Mughal forts",
    mustVisit: ["Taj Mahal", "Agra Fort", "Mehtab Bagh", "Fatehpur Sikri"],
    localFood: ["Agra Petha", "Bedai & Jalebi", "Mughlai Kebabs", "Dalmoth"],
    bestTip: "Visit the Taj Mahal at sunrise (note: closed on Fridays).",
  },
  kolkata: {
    name: "Kolkata",
    regionalName: "কলকাতা",
    languageLabel: "Bengali",
    scope: "domestic",
    lat: 22.5726,
    lng: 88.3639,
    tagline: "City of Joy, trams & culinary icons",
    mustVisit: ["Victoria Memorial", "Howrah Bridge", "Park Street", "Prinsep Ghat"],
    localFood: ["Kathi Rolls", "Phuchka", "Kosha Mangsho", "Mishti Doi & Rosogolla"],
    bestTip: "Explore North Kolkata heritage walks early morning before brunch.",
  },
  bhubaneswar: {
    name: "Bhubaneswar",
    regionalName: "ଭୁବନେଶ୍ୱର",
    languageLabel: "Odia",
    scope: "domestic",
    lat: 20.2961,
    lng: 85.8245,
    tagline: "Temple City & gateway to Puri & Konark",
    mustVisit: ["Lingaraj Temple", "Udayagiri & Khandagiri Caves", "Dhauli Shanti Stupa", "Nandankanan"],
    localFood: ["Dalma", "Chhena Poda", "Pakhala Bhata", "Dahibara Aloodum"],
    bestTip: "Combine Bhubaneswar, Puri, and Konark Sun Temple in a 3-day golden triangle.",
  },
  guwahati: {
    name: "Guwahati",
    regionalName: "গুৱাহাটী",
    languageLabel: "Assamese",
    scope: "domestic",
    lat: 26.1445,
    lng: 91.7362,
    tagline: "Brahmaputra riverfront & Northeast gateway",
    mustVisit: ["Kamakhya Temple", "Umananda Island", "Assam State Museum", "Brahmaputra Riverfront"],
    localFood: ["Assamese Thali", "Masor Tenga", "Pitha", "Assam Tea"],
    bestTip: "Easy road connection uphill to Shillong and Cherrapunji (~3h).",
  },
  leh: {
    name: "Leh",
    regionalName: "གླེ་ / लेह",
    languageLabel: "Ladakhi / Hindi",
    scope: "domestic",
    lat: 34.1526,
    lng: 77.5771,
    tagline: "High-altitude monasteries, passes & turquoise lakes",
    mustVisit: ["Shanti Stupa", "Pangong Tso", "Nubra Valley", "Thiksey Monastery"],
    localFood: ["Thukpa", "Skyu", "Butter Tea", "Apricot Jam"],
    bestTip: "Rest for 24–48 hours in Leh to acclimatize before crossing Khardung La.",
  },

  // --- International Destinations (English + Regional Script Names) --------
  tokyo: {
    name: "Tokyo",
    regionalName: "東京",
    languageLabel: "Japanese",
    scope: "international",
    lat: 35.6762,
    lng: 139.6503,
    tagline: "Neon skylines, shrines & ramen alleys",
    mustVisit: ["Shibuya Crossing", "Senso-ji Temple", "Shinjuku Omoide Yokocho", "Meiji Shrine"],
    localFood: ["Tonkotsu Ramen", "Tsukiji Sushi", "Matcha Parfait", "Izakaya Yakitori"],
    bestTip: "Load Suica/PASMO cards on phones for instant metro & convenience store splits.",
  },
  kyoto: {
    name: "Kyoto",
    regionalName: "京都",
    languageLabel: "Japanese",
    scope: "international",
    lat: 35.0116,
    lng: 135.7681,
    tagline: "Ancient shrines, bamboo groves & tea houses",
    mustVisit: ["Fushimi Inari Taisha", "Arashiyama Bamboo Grove", "Kinkaku-ji", "Gion District"],
    localFood: ["Matcha Sweets", "Kaiseki", "Nishiki Market Skewers", "Kyo-Ramen"],
    bestTip: "Arrive at Fushimi Inari before 7:30 AM for peaceful torii gate photos.",
  },
  paris: {
    name: "Paris",
    regionalName: "Paris (Île-de-France)",
    languageLabel: "French",
    scope: "international",
    lat: 48.8566,
    lng: 2.3522,
    tagline: "Art, boulevards & Seine riverside cafes",
    mustVisit: ["Eiffel Tower", "Louvre Museum", "Montmartre", "Le Marais"],
    localFood: ["Croissants", "Crêpes", "Steak Frites", "Macarons"],
    bestTip: "Get a Navigo Easy transit pass for effortless group metro rides.",
  },
  dubai: {
    name: "Dubai",
    regionalName: "دبي",
    languageLabel: "Arabic",
    scope: "international",
    lat: 25.2048,
    lng: 55.2708,
    tagline: "Futuristic skyline, desert safaris & souks",
    mustVisit: ["Burj Khalifa", "Al Fahidi Historical District", "Dubai Marina", "Desert Safari"],
    localFood: ["Shawarma", "Kunafa", "Al Machboos", "Karak Chai"],
    bestTip: "Book desert safari & Burj Khalifa sunset slots upfront as shared fixed costs.",
  },
  bangkok: {
    name: "Bangkok",
    regionalName: "กรุงเทพมหานคร",
    languageLabel: "Thai",
    scope: "international",
    lat: 13.7563,
    lng: 100.5018,
    tagline: "Golden temples, river ferries & night markets",
    mustVisit: ["Grand Palace", "Wat Arun", "Chatuchak Weekend Market", "Chinatown (Yaowarat)"],
    localFood: ["Pad Thai", "Mango Sticky Rice", "Tom Yum Goong", "Boat Noodles"],
    bestTip: "Use BTS Skytrain and Chao Phraya express boats to bypass peak traffic.",
  },
  seoul: {
    name: "Seoul",
    regionalName: "서울",
    languageLabel: "Korean",
    scope: "international",
    lat: 37.5665,
    lng: 126.978,
    tagline: "Palaces, street markets & late-night neighborhoods",
    mustVisit: ["Gyeongbokgung Palace", "Bukchon Hanok Village", "Myeongdong", "N Seoul Tower"],
    localFood: ["Korean BBQ", "Tteokbokki", "Bibimbap", "Bingsu"],
    bestTip: "Grab T-money cards at the airport for seamless group transit.",
  },
  rome: {
    name: "Rome",
    regionalName: "Roma",
    languageLabel: "Italian",
    scope: "international",
    lat: 41.9028,
    lng: 12.4964,
    tagline: "Eternal City of piazzas, ruins & trattorias",
    mustVisit: ["Colosseum", "Trevi Fountain", "Pantheon", "Trastevere"],
    localFood: ["Cacio e Pepe", "Supplì", "Gelato", "Carbonara"],
    bestTip: "Pre-book Colosseum and Vatican timed entry tickets weeks ahead.",
  },
  munich: {
    name: "Munich",
    regionalName: "München",
    languageLabel: "German",
    scope: "international",
    lat: 48.1351,
    lng: 11.582,
    tagline: "Bavarian squares, parks & Alpine day trips",
    mustVisit: ["Marienplatz", "English Garden", "Nymphenburg Palace", "Viktualienmarkt"],
    localFood: ["Brezel (Pretzel)", "Weisswurst", "Kaiserschmarrn", "Apfelstrudel"],
    bestTip: "Split a Bayern-Ticket for unlimited regional rail day trips to Neuschwanstein.",
  },
  athens: {
    name: "Athens",
    regionalName: "Αθήνα",
    languageLabel: "Greek",
    scope: "international",
    lat: 37.9838,
    lng: 23.7275,
    tagline: "Ancient Acropolis & sunlit Plaka alleys",
    mustVisit: ["Acropolis & Parthenon", "Plaka Old Town", "Acropolis Museum", "Mount Lycabettus"],
    localFood: ["Souvlaki", "Moussaka", "Spanakopita", "Loukoumades"],
    bestTip: "Use the Piraeus ferry terminal to island-hop to Santorini or Milos.",
  },
  cairo: {
    name: "Cairo",
    regionalName: "القاهرة",
    languageLabel: "Arabic",
    scope: "international",
    lat: 30.0444,
    lng: 31.2357,
    tagline: "Pyramids of Giza, Nile feluccas & Khan el-Khalili",
    mustVisit: ["Pyramids of Giza", "Grand Egyptian Museum", "Khan el-Khalili", "Citadel of Saladin"],
    localFood: ["Koshari", "Ta'ameya", "Ful Medames", "Om Ali"],
    bestTip: "Hire a shared group guide and driver for Giza + Saqqara on Day 1.",
  },
  istanbul: {
    name: "Istanbul",
    regionalName: "İstanbul",
    languageLabel: "Turkish",
    scope: "international",
    lat: 41.0082,
    lng: 28.9784,
    tagline: "Where Europe meets Asia across the Bosphorus",
    mustVisit: ["Hagia Sophia", "Grand Bazaar", "Galata Tower", "Bosphorus Ferry"],
    localFood: ["Baklava", "Simit", "İskender Kebab", "Turkish Tea"],
    bestTip: "Cross between Karaköy and Kadıköy on the public ferry at sunset.",
  },
  beijing: {
    name: "Beijing",
    regionalName: "北京",
    languageLabel: "Chinese (Mandarin)",
    scope: "international",
    lat: 39.9042,
    lng: 116.4074,
    tagline: "Imperial palaces, hutongs & the Great Wall",
    mustVisit: ["Great Wall (Mutianyu)", "Forbidden City", "Temple of Heaven", "Summer Palace"],
    localFood: ["Peking Duck", "Jianbing", "Zhajiangmian", "Dumplings"],
    bestTip: "Split a private van for a sunrise Great Wall trip to avoid tour buses.",
  },
  singapore: {
    name: "Singapore",
    regionalName: "Singapura · 新加坡 · சிங்கப்பூர்",
    languageLabel: "Malay / Chinese / Tamil",
    scope: "international",
    lat: 1.3521,
    lng: 103.8198,
    tagline: "Garden city, hawker culture & Marina Bay",
    mustVisit: ["Gardens by the Bay", "Marina Bay Sands", "Chinatown & Little India", "Sentosa"],
    localFood: ["Hainanese Chicken Rice", "Laksa", "Chilli Crab", "Kaya Toast"],
    bestTip: "Tap contactless cards directly on MRT gates — no transit card needed.",
  },
  london: {
    name: "London",
    regionalName: "London (Greater London)",
    languageLabel: "English",
    scope: "international",
    lat: 51.5072,
    lng: -0.1276,
    tagline: "Thames landmarks, free museums & food markets",
    mustVisit: ["Tower Bridge", "British Museum", "Borough Market", "Camden Town"],
    localFood: ["Fish & Chips", "Sunday Roast", "Borough Market Street Food", "Scones & Tea"],
    bestTip: "Tap the same contactless card daily to benefit from TfL daily fare capping.",
  },
};

export function lookupCityGuide(cityName: string): CityGuide | null {
  const key = cityName.trim().toLowerCase();
  if (!key) return null;
  if (CITY_DIRECTORY[key]) return CITY_DIRECTORY[key];

  // Also match regional names (e.g. "जयपुर", "東京", "मुंबई", "Roma")
  for (const [k, guide] of Object.entries(CITY_DIRECTORY)) {
    if (
      key.includes(k) ||
      k.includes(key) ||
      guide.regionalName.toLowerCase().includes(key)
    ) {
      return guide;
    }
  }
  return null;
}

/**
 * Resolve the bilingual display representation of any stop:
 * - For domestic stops: English name + regional state language name (e.g. Jaipur · जयपुर)
 * - For international stops: English name + local/regional name (e.g. Tokyo · 東京)
 */
export function resolveStopBilingual(stop: Pick<RouteStop, "name" | "regionalName">): {
  englishName: string;
  regionalName: string | null;
  languageLabel: string | null;
  scope: "domestic" | "international" | null;
  combinedLabel: string;
} {
  const guide = lookupCityGuide(stop.name);
  const englishName = guide ? guide.name : stop.name;
  const regionalName = stop.regionalName?.trim() || guide?.regionalName || null;
  const languageLabel = guide?.languageLabel ?? null;
  const scope = guide?.scope ?? null;

  const showRegional =
    Boolean(regionalName) &&
    regionalName!.toLowerCase() !== englishName.toLowerCase();

  return {
    englishName,
    regionalName: showRegional ? regionalName : null,
    languageLabel,
    scope,
    combinedLabel: showRegional ? `${englishName} · ${regionalName}` : englishName,
  };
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
