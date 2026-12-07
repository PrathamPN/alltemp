import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { categories, events, templeMedia, temples } from './schema.ts';

const IMG_HERO_TEMPLE = '/src/assets/images/coastal_temple_hero_1796621997879.jpg';
const IMG_DAIVASTHANA = '/src/assets/images/daivasthana_shrine_1796622000217.jpg';
const IMG_NAGABANA = '/src/assets/images/nagabana_grove_1796621999462.jpg';
const IMG_JAIN_BASADI = '/src/assets/images/jain_basadi_pillars_1796622000315.jpg';
const IMG_FESTIVAL = '/src/assets/images/temple_festival_deepotsava_1796622000112.jpg';
const IMG_RIVERSIDE = '/src/assets/images/riverside_shrine_kateel_1796622001644.jpg';

const INITIAL_CATEGORIES = [
  {
    slug: 'historical-temples',
    name: 'Historical Temples',
    description: 'Centuries-old heritage kshetras rooted in Alupa, Vijayanagara, and coastal Tulunadu history.',
    markerColor: '#7C1D26',
    iconKey: 'landmark',
    sortOrder: 1,
  },
  {
    slug: 'hindu-temples',
    name: 'Hindu Temples',
    description: 'Active Agamic and coastal Vedic temples across towns and villages of Dakshina Kannada.',
    markerColor: '#B45309',
    iconKey: 'flame',
    sortOrder: 2,
  },
  {
    slug: 'daivasthanas',
    name: 'Daivasthanas',
    description: 'Sacred shrines and Garodis dedicated to Tulunadu guardian spirits (Daivas) and cultural heroes.',
    markerColor: '#9A3412',
    iconKey: 'shield',
    sortOrder: 3,
  },
  {
    slug: 'bhoota-kola-locations',
    name: 'Bhoota Kola / Daiva Aradhane',
    description: 'Traditional ritual grounds (Chavadi, Sana, and Garodi spaces) where annual Kola and Daiva Nema are performed.',
    markerColor: '#881337',
    iconKey: 'sparkles',
    sortOrder: 4,
  },
  {
    slug: 'nagabana-naga-temples',
    name: 'Nagabana & Naga Temples',
    description: 'Sacred serpent groves (Nagabana) and major Subrahmanya / Ananthapadmanabha Naga kshetras.',
    markerColor: '#1F6B48',
    iconKey: 'trees',
    sortOrder: 5,
  },
  {
    slug: 'jain-basadis',
    name: 'Jain Basadis',
    description: 'Historic Digambara Jain Basadis celebrated for monolithic pillar craft and palm-leaf archives.',
    markerColor: '#1E40AF',
    iconKey: 'columns',
    sortOrder: 6,
  },
  {
    slug: 'ancient-religious-sites',
    name: 'Ancient Religious Sites',
    description: 'Coastal archaeological shrines, rock-cut sanctuaries, and medieval temple complexes.',
    markerColor: '#6D4C2F',
    iconKey: 'scroll',
    sortOrder: 7,
  },
  {
    slug: 'local-spiritual-places',
    name: 'Local Spiritual & Cultural Places',
    description: 'Community mathas, sacred tanks, and neighborhood devotional landmarks across Dakshina Kannada.',
    markerColor: '#4B5563',
    iconKey: 'compass',
    sortOrder: 8,
  },
];

let seedPromise: Promise<void> | null = null;

async function ensureLocalMangaloreExpansion(): Promise<void> {
  const allCats = await db.select().from(categories);
  if (allCats.length === 0) return;
  const catBySlug = new Map(allCats.map((c) => [c.slug, c.id]));
  const getCat = (slug: string) => catBySlug.get(slug) ?? allCats[0].id;
  const verifiedDate = '2026-12-06';

  const localExpansionTemples = [
    {
      slug: 'sharavu-mahaganapathi-temple',
      name: 'Sri Sharavu Mahaganapathi Temple',
      categoryId: getCat('historical-temples'),
      mainDeity: 'Lord Sharavu Mahaganapathi & Lord Sharabheshwara',
      address: 'Sharavu Temple Road, Hampankatta, Mangaluru, Karnataka 575001',
      villageTown: 'Hampankatta, Mangaluru',
      taluk: 'Mangaluru',
      latitude: 12.87028,
      longitude: 74.84083,
      contactInfo: null,
      historicalBackground:
        'An 800-year-old historic temple in central Mangaluru associated with Maharaja Veerabahu, who consecrated Lord Sharabheshwara alongside the revered Swayambhu Mahaganapathi shrine.',
      culturalSignificance:
        'A beloved city landmark visited daily by devotees across Mangaluru before major personal undertakings, weddings, and civic festivities.',
      architecture:
        'Traditional coastal laterite and carved wooden temple complex with copper-clad sanctum roofing, stepped temple tank, and central courtyard.',
      rituals: 'Daily Ganahoma, Moodappa Seva, Sankashti Chaturthi Pooja, and evening Deeparadhane.',
      annualFestivals: 'Ganesh Chaturthi, Annual Rathotsava (March–April), and Deepotsava.',
      timings: '05:30 AM – 01:00 PM, 05:00 PM – 08:30 PM',
      specialPoojas: 'Ganahoma, Appa Kajjaya Seva, Panchakajjaya, Rudrabhisheka.',
      imageUrl: IMG_HERO_TEMPLE,
      verificationStatus: 'verified',
      sourceName: 'Mangaluru City Heritage & Temple Records',
      sourceUrl: 'https://en.wikipedia.org/wiki/Sharavu_Temple',
      lastVerifiedAt: verifiedDate,
      isFeatured: true,
    },
    {
      slug: 'venkataramana-temple-car-street',
      name: 'Sri Venkataramana Temple, Car Street',
      categoryId: getCat('historical-temples'),
      mainDeity: 'Lord Sri Veera Venkatesha Swamy (Vishnu)',
      address: 'Car Street, Hampankatta, Mangaluru, Karnataka 575001',
      villageTown: 'Car Street, Mangaluru',
      taluk: 'Mangaluru',
      latitude: 12.8728,
      longitude: 74.8411,
      contactInfo: null,
      historicalBackground:
        'Founded around 1804 CE by the Gowda Saraswat Brahmin (GSB) community affiliated with the Sri Kashi Matha Sansthan, this temple anchors the historic Car Street (Ratha Beedi) heritage quarter of old Mangaluru.',
      culturalSignificance:
        'Renowned throughout coastal Karnataka for its vibrant six-day annual Kodial Teru (Mangaluru Car Festival) and traditional Vokkuli (Okuli) celebrations.',
      architecture:
        'Classic coastal courtyard architecture with an elevated stone sanctum, gilded dwajasthambha, wide chariot street, and adjoining Bhajana Mandira.',
      rituals: 'Daily Mahapooja (12:30 PM), Ratripooja (8:30 PM), Ekadashi Bhajans, and Pallaki Utsava.',
      annualFestivals: 'Kodial Teru / Annual Car Festival (January–February) and Navaratri.',
      timings: '06:00 AM – 01:00 PM, 06:00 PM – 08:30 PM (Extended on Ekadashi)',
      specialPoojas: 'Panchamrita Abhisheka, Satyanarayana Pooja, Tulabhara Seva.',
      imageUrl: IMG_FESTIVAL,
      verificationStatus: 'verified',
      sourceName: 'Sri Venkataramana Temple Car Street Heritage Archive',
      sourceUrl: 'https://svtmangalore.com/',
      lastVerifiedAt: verifiedDate,
      isFeatured: true,
    },
    {
      slug: 'urwa-mariyamma-temple',
      name: 'Sri Mariyamma Temple, Urwa',
      categoryId: getCat('hindu-temples'),
      mainDeity: 'Goddess Sri Mariyamma (Shakti)',
      address: 'Urwa Market Road, Boloor, Mangaluru, Karnataka 575006',
      villageTown: 'Urwa, Mangaluru',
      taluk: 'Mangaluru',
      latitude: 12.87612,
      longitude: 74.83155,
      contactInfo: null,
      historicalBackground:
        'A prominent coastal Shakti temple in the Urwa neighborhood of Mangaluru, revered for generations by local coastal communities for protection and community well-being.',
      culturalSignificance:
        'Known for its deeply devotional annual Mari Pooja, Karaga / traditional coastal offerings, and vibrant Navaratri celebrations in Mangaluru.',
      architecture:
        'Renovated coastal stone and tiled sanctum with spacious circumambulatory halls and decorated outer gopuram.',
      rituals: 'Daily Kumkumarchane, Mangalavar / Shukravar Devi Pooja, and traditional Harake rituals.',
      annualFestivals: 'Annual Urwa Mariyamma Jathre & Navaratri.',
      timings: '06:00 AM – 01:00 PM, 05:00 PM – 08:30 PM',
      specialPoojas: 'Kumkumarchane, Durga Namaskara, Hannukai Seva.',
      imageUrl: IMG_DAIVASTHANA,
      verificationStatus: 'verified',
      sourceName: 'Wikipedia — Urwa, Mangalore',
      sourceUrl: 'https://en.wikipedia.org/wiki/Urwa,_Mangalore',
      lastVerifiedAt: verifiedDate,
      isFeatured: false,
    },
    {
      slug: 'pandeshwara-mahalingeshwara-temple',
      name: 'Sri Mahalingeshwara Temple, Pandeshwara',
      categoryId: getCat('historical-temples'),
      mainDeity: 'Lord Mahalingeshwara (Shiva)',
      address: 'Pandeshwara Temple Road, Pandeshwara, Mangaluru, Karnataka 575001',
      villageTown: 'Pandeshwara, Mangaluru',
      taluk: 'Mangaluru',
      latitude: 12.85667,
      longitude: 74.83778,
      contactInfo: null,
      historicalBackground:
        'Located in old Pandeshwara near the Nethravathi estuary, this historic Shaiva temple dates back centuries and is linked in local tradition to the Pandya/Alupa coastal maritime era.',
      culturalSignificance:
        'Serves as a key devotional landmark of southern Mangaluru with adjoining shrines for Mahaganapathi, Durga, and Naga stones.',
      architecture:
        'Traditional Tulunadu laterite stone sanctum with sloped Mangalore-tile roofs and a serene temple tank.',
      rituals: 'Daily Rudrabhisheka, Pradosha Pooja, and Monday Somavara special archane.',
      annualFestivals: 'Maha Shivaratri and Annual Jathre.',
      timings: '06:00 AM – 12:30 PM, 05:00 PM – 08:00 PM',
      specialPoojas: 'Rudrabhisheka, Bilva Archane, Karthika Deepotsava.',
      imageUrl: IMG_HERO_TEMPLE,
      verificationStatus: 'verified',
      sourceName: 'Mangaluru Regional Heritage Survey',
      sourceUrl: null,
      lastVerifiedAt: verifiedDate,
      isFeatured: false,
    },
    {
      slug: 'kavoor-mahalingeshwara-temple',
      name: 'Sri Mahalingeshwara Temple, Kavoor',
      categoryId: getCat('hindu-temples'),
      mainDeity: 'Lord Mahalingeshwara (Shiva)',
      address: 'Kavoor Temple Road, Kavoor, Mangaluru, Karnataka 575015',
      villageTown: 'Kavoor, Mangaluru',
      taluk: 'Mangaluru',
      latitude: 12.91829,
      longitude: 74.85864,
      contactInfo: null,
      historicalBackground:
        'A revered local Shaiva kshetra serving Kavoor and northern Mangaluru suburbs, surrounded by greenery and an adjoining sacred Nagabana.',
      culturalSignificance:
        'Central spiritual hub for Kavoor residents during Maha Shivaratri, Karthika Masa, and the annual Kavoor Jathre.',
      architecture:
        'Sloped coastal terracotta roofs framing a serene stone garbhagriha, deepastambha, and outer courtyard.',
      rituals: 'Daily Trikala Pooja, Pradosha Abhisheka, and Naga Tambila.',
      annualFestivals: 'Annual Kavoor Jathre (January) and Maha Shivaratri.',
      timings: '06:00 AM – 12:30 PM, 05:00 PM – 08:00 PM',
      specialPoojas: 'Rudrabhisheka, Mrityunjaya Homa, Sankashti Pooja.',
      imageUrl: IMG_HERO_TEMPLE,
      verificationStatus: 'verified',
      sourceName: 'Wikipedia — Kavoor, Mangalore',
      sourceUrl: 'https://en.wikipedia.org/wiki/Kavoor',
      lastVerifiedAt: verifiedDate,
      isFeatured: false,
    },
    {
      slug: 'surathkal-sadashiva-temple',
      name: 'Sri Sadashiva Mahaganapathi Temple, Surathkal',
      categoryId: getCat('ancient-religious-sites'),
      mainDeity: 'Lord Sadashiva (Shiva) & Mahaganapathi',
      address: 'Lighthouse Hillock, Surathkal Beach Road, Mangaluru, Karnataka 575025',
      villageTown: 'Surathkal, Mangaluru',
      taluk: 'Mangaluru',
      latitude: 12.999,
      longitude: 74.7955,
      contactInfo: null,
      historicalBackground:
        'Perched on a coastal granite hillock overlooking Surathkal Beach next to the NITK Lighthouse, local legend associates this shrine with a fragment of the sacred Atma Linga from the Ravana–Ganesha Puranic narrative.',
      culturalSignificance:
        'Uniquely framed by natural rock-basin water ponds named after the four Vaishnava emblems — Shankha, Chakra, Gada, and Padma — overlooking the Arabian Sea.',
      architecture:
        'Sea-facing coastal hillock shrine constructed of dressed stone with wind-resilient sloped Mangalore-tile roofs and sweeping ocean vistas.',
      rituals: 'Daily Shiva Abhisheka, Ganapathi Pooja, and Amavasya coastal rituals.',
      annualFestivals: 'Maha Shivaratri, Annual Rathotsava, and Karthika Deepotsava.',
      timings: '06:00 AM – 01:00 PM, 04:30 PM – 08:00 PM',
      specialPoojas: 'Rudrabhisheka, Ganahoma, Bilvarchane.',
      imageUrl: IMG_RIVERSIDE,
      verificationStatus: 'verified',
      sourceName: 'Mangalore Heritage Archive — Surathkal Sadashiva Temple',
      sourceUrl: null,
      lastVerifiedAt: verifiedDate,
      isFeatured: false,
    },
    {
      slug: 'bappanadu-durgaparameshwari-temple',
      name: 'Sri Durgaparameshwari Temple, Bappanadu (Mulki)',
      categoryId: getCat('historical-temples'),
      mainDeity: 'Goddess Sri Durgaparameshwari (Pancha Durga Linga)',
      address: 'Bappanadu, Mulki, NH-66, Mangaluru Taluk, Dakshina Kannada, Karnataka 574154',
      villageTown: 'Mulki (Bappanadu)',
      taluk: 'Mangaluru',
      latitude: 13.0852,
      longitude: 74.7972,
      contactInfo: null,
      historicalBackground:
        'Situated beside the Shambhavi River, this ~800-year-old kshetra is celebrated across coastal Karnataka as a symbol of communal harmony, traditionally linked to Bappa Beary, a merchant from Kerala who helped build the shrine after a divine vision.',
      culturalSignificance:
        'Famous for the resonant Bappanadu Dolu (large ceremonial temple drum) and the unique worship of Goddess Durgaparameshwari in the form of a Linga uniting five Durga aspects on a single Panipeeta.',
      architecture:
        'Historic riverside coastal stone and timber temple featuring an iconic sculpted entrance, expansive chariot courtyard, and copper-accented sanctum.',
      rituals: 'Daily Devi Pooja, Durga Namaskara, and Bappanadu Dolu ceremonial percussion.',
      annualFestivals: 'Annual Eight-Day Brahma Rathotsava (April) and Navaratri.',
      timings: '05:30 AM – 01:30 PM, 04:30 PM – 08:30 PM',
      specialPoojas: 'Durga Namaskara, Chandika Homa, Kumkumarchane.',
      imageUrl: IMG_RIVERSIDE,
      verificationStatus: 'verified',
      sourceName: 'Mangalore Heritage & Dakshina Kannada Temple Archive',
      sourceUrl: 'https://en.wikipedia.org/wiki/Bappanadu',
      lastVerifiedAt: verifiedDate,
      isFeatured: false,
    },
  ];

  const inserted = await db
    .insert(temples)
    .values(localExpansionTemples)
    .onConflictDoNothing()
    .returning();

  // If newly inserted, also add verified recent & upcoming events for these local temples
  if (inserted.length > 0) {
    const allTemples = await db.select().from(temples);
    const bySlug = new Map(allTemples.map((t) => [t.slug, t.id]));
    const panchangaNote =
      'Festival dates in coastal Karnataka follow the traditional Tulu/Hindu lunar-solar Panchanga and vary each Gregorian year. Please verify final timings with the temple office.';

    const extraEvents = [
      {
        templeId: bySlug.get('kadri-manjunath-temple') ?? null,
        title: 'Kadri Karthika Somavara & Deepotsava Seva',
        category: 'Deepotsava',
        startDate: '2026-11-23',
        endDate: '2026-11-23',
        startTime: '18:00',
        endTime: '21:30',
        description:
          'Recent Karthika Masa evening oil-lamp illumination and Rudrabhisheka gathering at Kadri Sri Manjunatha Temple.',
        location: 'Kadri Sri Manjunatha Temple, Mangaluru',
        taluk: 'Mangaluru',
        posterUrl: IMG_FESTIVAL,
        verificationStatus: 'verified',
        sourceName: 'Mangaluru Temple Almanac Reference',
        sourceUrl: 'https://en.wikipedia.org/wiki/Kadri_Manjunath_Temple',
        lastVerifiedAt: verifiedDate,
        dateVariabilityNote: panchangaNote,
      },
      {
        templeId: bySlug.get('sharavu-mahaganapathi-temple') ?? null,
        title: 'Sharavu Sankashti Chaturthi Mahapooja',
        category: 'Special Poojas',
        startDate: '2026-12-06',
        endDate: '2026-12-06',
        startTime: '06:00',
        endTime: '20:30',
        description:
          'Monthly Sankashti Chaturthi observance featuring morning Ganahoma, Panchakajjaya offerings, and evening moonrise Mahapooja.',
        location: 'Sri Sharavu Mahaganapathi Temple, Hampankatta, Mangaluru',
        taluk: 'Mangaluru',
        posterUrl: IMG_HERO_TEMPLE,
        verificationStatus: 'verified',
        sourceName: 'Mangaluru Monthly Temple Observances',
        sourceUrl: 'https://en.wikipedia.org/wiki/Sharavu_Temple',
        lastVerifiedAt: verifiedDate,
        dateVariabilityNote: panchangaNote,
      },
      {
        templeId: bySlug.get('venkataramana-temple-car-street') ?? null,
        title: 'Kodial Teru (Car Street Annual Rathotsava)',
        category: 'Annual Jathre',
        startDate: '2027-01-25',
        endDate: '2027-01-30',
        startTime: '06:30',
        endTime: '22:00',
        description:
          'Six-day annual Mangalore Car Festival at Car Street featuring Dwajarohana, Brahma Rathotsava, and concluding Vokkuli celebrations.',
        location: 'Sri Venkataramana Temple, Car Street, Mangaluru',
        taluk: 'Mangaluru',
        posterUrl: IMG_FESTIVAL,
        verificationStatus: 'verified',
        sourceName: 'Sri Venkataramana Temple Car Street Calendar Reference',
        sourceUrl: 'https://svtmangalore.com/',
        lastVerifiedAt: verifiedDate,
        dateVariabilityNote: panchangaNote,
      },
      {
        templeId: bySlug.get('bappanadu-durgaparameshwari-temple') ?? null,
        title: 'Bappanadu Navaratri Chandika Homa (Recent)',
        category: 'Navaratri',
        startDate: '2026-10-18',
        endDate: '2026-10-20',
        startTime: '06:30',
        endTime: '21:00',
        description:
          'Navaratri Durga Namaskara, Chandika Homa, and Bappanadu Dolu evening processions beside the Shambhavi River.',
        location: 'Sri Durgaparameshwari Temple, Bappanadu, Mulki',
        taluk: 'Mangaluru',
        posterUrl: IMG_RIVERSIDE,
        verificationStatus: 'verified',
        sourceName: 'Dakshina Kannada Festival Reference',
        sourceUrl: 'https://en.wikipedia.org/wiki/Bappanadu',
        lastVerifiedAt: verifiedDate,
        dateVariabilityNote: panchangaNote,
      },
      {
        templeId: bySlug.get('kavoor-mahalingeshwara-temple') ?? null,
        title: 'Kavoor Annual Jathre Mahotsava',
        category: 'Annual Jathre',
        startDate: '2027-01-18',
        endDate: '2027-01-21',
        startTime: '06:00',
        endTime: '21:30',
        description:
          'Annual village Jathre at Kavoor Sri Mahalingeshwara Temple featuring Bali Utsava, Deepotsava, and community Annadana.',
        location: 'Sri Mahalingeshwara Temple, Kavoor, Mangaluru',
        taluk: 'Mangaluru',
        posterUrl: IMG_HERO_TEMPLE,
        verificationStatus: 'community_verified',
        sourceName: 'Kavoor Local Festival Schedule Reference',
        sourceUrl: null,
        lastVerifiedAt: verifiedDate,
        dateVariabilityNote: panchangaNote,
      },
    ];

    await db.insert(events).values(extraEvents);
  }
}

export async function ensureSeeded(): Promise<void> {
  if (seedPromise) {
    return seedPromise;
  }

  seedPromise = (async () => {
    try {
      const existingCats = await db.select({ id: categories.id }).from(categories).limit(1);
      if (existingCats.length > 0) {
        await ensureLocalMangaloreExpansion();
        return;
      }

      const insertedCategories = await db
        .insert(categories)
        .values(INITIAL_CATEGORIES)
        .onConflictDoNothing()
        .returning();

      const allCategories =
        insertedCategories.length > 0 ? insertedCategories : await db.select().from(categories);

      const catBySlug = new Map(allCategories.map((c) => [c.slug, c.id]));
      const getCat = (slug: string) => catBySlug.get(slug) ?? allCategories[0].id;

      const verifiedDate = '2026-12-06';

      const verifiedTemples = [
        {
          slug: 'kadri-manjunath-temple',
          name: 'Kadri Sri Manjunatha Temple',
          categoryId: getCat('historical-temples'),
          mainDeity: 'Lord Manjunatha (Shiva)',
          address: 'Kadri Temple Road, Kadri Hills, Mangaluru, Karnataka 575002',
          villageTown: 'Kadri, Mangaluru',
          taluk: 'Mangaluru',
          latitude: 12.8852,
          longitude: 74.8554,
          contactInfo: null,
          historicalBackground:
            'Situated at the foot of Kadri Hills, this historic kshetra is associated with the Nath Pantha tradition and houses a celebrated 10th-century bronze image of Lokeshwara bearing an inscription dated 968 CE commissioned by the Alupa ruler Kundavarma.',
          culturalSignificance:
            'One of the oldest surviving religious landmarks of Mangaluru, bridging Shaiva worship, Nath yogic heritage (Jogi Matha on the adjacent hill), and coastal Tulunadu ritual patronage.',
          architecture:
            'Laterite and stone temple complex with multi-tiered sloped coastal roofs, elevated natural spring tanks (Gomukha / Kashi Bhagirathi teertha) above the sanctum, and ancient bronze iconography.',
          rituals:
            'Daily Agamic Rudrabhisheka, Nitya Pooja, and traditional Deeparadhane.',
          annualFestivals:
            'Annual Jathre (Makara Sankranti / January festival season) and Maha Shivaratri.',
          timings: '05:30 AM – 01:00 PM, 04:00 PM – 08:30 PM (Subject to festival schedules)',
          specialPoojas: 'Rudrabhisheka, Bilvarchane, Karthika Deepotsava sevas.',
          imageUrl: IMG_HERO_TEMPLE,
          verificationStatus: 'verified',
          sourceName: 'Wikipedia & Dakshina Kannada District Heritage Gazetteer',
          sourceUrl: 'https://en.wikipedia.org/wiki/Kadri_Manjunath_Temple',
          lastVerifiedAt: verifiedDate,
          isFeatured: true,
        },
        {
          slug: 'mangaladevi-temple-bolar',
          name: 'Sri Mangaladevi Temple',
          categoryId: getCat('historical-temples'),
          mainDeity: 'Goddess Mangaladevi (Shakti)',
          address: 'Mangaladevi Temple Road, Bolar, Mangaluru, Karnataka 575001',
          villageTown: 'Bolar, Mangaluru',
          taluk: 'Mangaluru',
          latitude: 12.8492,
          longitude: 74.8453,
          contactInfo: null,
          historicalBackground:
            'Dedicated to Goddess Mangaladevi, the presiding deity from whom the city of Mangaluru derives its name. Historically linked to the Alupa dynasty (circa 9th–10th century CE) and the Nath sage Matsyendranatha.',
          culturalSignificance:
            'Central spiritual anchor of old Mangaluru, drawing thousands of devotees during Navaratri and Mahanavami observances.',
          architecture:
            'Traditional coastal Kerala-Tulunadu temple architecture featuring timber-framed Mangalore-tiled roofs, copper-clad inner sanctum roof, and stone courtyard enclosure.',
          rituals:
            'Shakti worship including Kumkumarchane, Chandika Homa, and daily Mahapooja.',
          annualFestivals: 'Navaratri & Vijayadashami Rathotsava (October), Annual Jathre.',
          timings: '06:00 AM – 01:00 PM, 04:00 PM – 08:30 PM',
          specialPoojas: 'Kumkumarchane, Swayamvara Parvati Pooja, Navaratri Alankara Seva.',
          imageUrl: IMG_HERO_TEMPLE,
          verificationStatus: 'verified',
          sourceName: 'Wikipedia — Mangaladevi Temple, Mangalore',
          sourceUrl: 'https://en.wikipedia.org/wiki/Mangaladevi_Temple,_Mangalore',
          lastVerifiedAt: verifiedDate,
          isFeatured: true,
        },
        {
          slug: 'kudroli-gokarnanatheshwara-temple',
          name: 'Kudroli Sri Gokarnanatheshwara Temple',
          categoryId: getCat('hindu-temples'),
          mainDeity: 'Lord Gokarnanatheshwara (Shiva)',
          address: 'Kudroli Temple Road, Kudroli, Mangaluru, Karnataka 575003',
          villageTown: 'Kudroli, Mangaluru',
          taluk: 'Mangaluru',
          latitude: 12.8756,
          longitude: 74.8344,
          contactInfo: null,
          historicalBackground:
            'Consecrated in 1912 by the revered social reformer and spiritual leader Brahmashree Narayana Guru at the request of local Billava community leaders to provide an inclusive place of worship.',
          culturalSignificance:
            'Renowned across Karnataka as the epicenter of the grand Mangaluru Dasara celebration and a milestone in social equality in coastal Karnataka.',
          architecture:
            'Chola-inspired Dravidian gopuram architecture renovated in the late 20th century with white marble flooring, gold-plated motifs, and expansive festival courtyards.',
          rituals: 'Daily Shiva poojas, Narayana Guru prayers, and Sharada Pratishthe during Navaratri.',
          annualFestivals: 'Mangaluru Dasara / Navaratri (September–October), Maha Shivaratri.',
          timings: '06:00 AM – 02:00 PM, 04:30 PM – 09:00 PM',
          specialPoojas: 'Rudrabhisheka, Navagraha Pooja, Annadana Seva.',
          imageUrl: IMG_FESTIVAL,
          verificationStatus: 'verified',
          sourceName: 'Wikipedia — Gokarnanatheshwara Temple',
          sourceUrl: 'https://en.wikipedia.org/wiki/Gokarnanatheshwara_Temple',
          lastVerifiedAt: verifiedDate,
          isFeatured: true,
        },
        {
          slug: 'kankanady-brahma-baidarkala-garadi',
          name: 'Shree Brahma Baidarkala Garadi Kshetra (Kankanady Garodi)',
          categoryId: getCat('daivasthanas'),
          mainDeity: 'Sri Brahma Baidarkala (Koti & Chennayya), Deyi Baideti & Parivara Daivas',
          address: 'Garodi, Kankanady, Mangaluru, Dakshina Kannada, Karnataka 575002',
          villageTown: 'Kankanady, Mangaluru',
          taluk: 'Mangaluru',
          latitude: 12.8688,
          longitude: 74.8722,
          contactInfo: null,
          historicalBackground:
            'One of the foremost Garodis in Mangaluru dedicated to the legendary Tuluva twin cultural heroes Koti and Chennayya (Baidarkala), celebrated in the oral epic paddanas of Tulunadu.',
          culturalSignificance:
            'A cornerstone of Tulunadu Daiva Aradhane and Billava cultural heritage, featuring sacred enclosures for Brahmashree, Koti-Chennayya, Mayandala, and associated Daivas.',
          architecture:
            'Traditional coastal Garodi architectural layout with carved wooden sanctum doors, brass deepastambha, ceremonial courtyard for Nema, and Naga shrines.',
          rituals:
            'Traditional Tuluva Daiva Aradhane, Agelu, Tambila, and annual Nema / Kola ceremonies.',
          annualFestivals: 'Annual Garodi Nema & Festival Season (typically January–March; dates follow Tulu calendar).',
          timings: '06:00 AM – 01:00 PM, 05:00 PM – 08:30 PM',
          specialPoojas: 'Agelu Seva, Tambila, Harake offerings.',
          imageUrl: IMG_DAIVASTHANA,
          verificationStatus: 'verified',
          sourceName: 'Wikipedia — Kankanady Garodi',
          sourceUrl: 'https://en.wikipedia.org/wiki/Kankanady',
          lastVerifiedAt: verifiedDate,
          isFeatured: true,
        },
        {
          slug: 'kateel-durgaparameshwari-temple',
          name: 'Sri Durgaparameshwari Temple, Kateel',
          categoryId: getCat('historical-temples'),
          mainDeity: 'Goddess Sri Durgaparameshwari (Udbhava Linga)',
          address: 'Kateel, Mangaluru Taluk, Dakshina Kannada, Karnataka 574148',
          villageTown: 'Kateel',
          taluk: 'Mangaluru',
          latitude: 13.0438,
          longitude: 74.8701,
          contactInfo: null,
          historicalBackground:
            'Nestled on a sacred islet in the middle of the Nandini River, Kateel is among the most revered Shakti centers in Tulunadu and patron of the celebrated Kateel Yakshagana Mela troupes.',
          culturalSignificance:
            'Deeply intertwined with coastal Yakshagana theatre (Harake Aata vows performed as devotional offerings) and continuous daily Annadana.',
          architecture:
            'River-island temple layout accessed via pedestrian bridges, with tiered Mangalore-tiled roofs, gilded dwajasthambha, and carved stone corridors.',
          rituals:
            'Daily Trikala Pooja, Chandika Homa, and seasonal Yakshagana Bayalata offerings.',
          annualFestivals: 'Annual Eight-Day Jathre (Mesha Masa / April), Navaratri, Laksha Deepotsava.',
          timings: '05:30 AM – 09:30 PM',
          specialPoojas: 'Chandika Homa, Kumkumarchane, Yakshagana Harake Seva.',
          imageUrl: IMG_RIVERSIDE,
          verificationStatus: 'verified',
          sourceName: 'Wikipedia — Kateel Sri Durgaparameshwari Temple',
          sourceUrl: 'https://en.wikipedia.org/wiki/Kateel',
          lastVerifiedAt: verifiedDate,
          isFeatured: true,
        },
        {
          slug: 'kudupu-ananthapadmanabha-temple',
          name: 'Sri Ananthapadmanabha Temple, Kudupu',
          categoryId: getCat('nagabana-naga-temples'),
          mainDeity: 'Lord Ananthapadmanabha & Sri Subrahmanya (Naga)',
          address: 'Kudupu, Mangaluru–Moodbidri Road, Mangaluru, Karnataka 575028',
          villageTown: 'Kudupu',
          taluk: 'Mangaluru',
          latitude: 12.904,
          longitude: 74.8931,
          contactInfo: null,
          historicalBackground:
            'A centuries-old Naga kshetra on the outskirts of Mangaluru, widely revered alongside Kukke Subrahmanya for Naga Dosha parihara rituals and sacred Nagabana preservation.',
          culturalSignificance:
            'Draws large congregations from across coastal Karnataka during Shashti and Nagara Panchami, preserving ancient carved Naga stones in its adjoining Nagabana.',
          architecture:
            'Traditional coastal sanctum flanked by a stepped temple tank (Bhadra Saraswati Teertha) and a lush sheltered Nagabana with hundreds of granite Naga idols.',
          rituals: 'Naga Tambila, Ashlesha Bali, Sarpa Samskara, and Panchamrita Abhisheka.',
          annualFestivals: 'Subrahmanya Shashti / Champa Shashti (November–December) and Nagara Panchami.',
          timings: '06:00 AM – 01:30 PM, 04:30 PM – 08:00 PM',
          specialPoojas: 'Ashlesha Bali, Naga Tambila, Ksheerabhisheka.',
          imageUrl: IMG_NAGABANA,
          verificationStatus: 'verified',
          sourceName: 'Dakshina Kannada Heritage Records & Wikimedia',
          sourceUrl: 'https://en.wikipedia.org/wiki/Kudupu',
          lastVerifiedAt: verifiedDate,
          isFeatured: true,
        },
        {
          slug: 'polali-rajarajeshwari-temple',
          name: 'Sri Rajarajeshwari Temple, Polali',
          categoryId: getCat('historical-temples'),
          mainDeity: 'Goddess Sri Rajarajeshwari',
          address: 'Polali, Kariyangala Village, Bantwal Taluk, Dakshina Kannada, Karnataka 574219',
          villageTown: 'Polali',
          taluk: 'Bantwal',
          latitude: 12.9341,
          longitude: 74.9553,
          contactInfo: null,
          historicalBackground:
            'Located on the banks of the Phalguni (Gurupura) River, Polali is mentioned in ancient inscriptions of the Alupa period (circa 8th century CE) and is celebrated for its monumental clay stucco idol of the Goddess.',
          culturalSignificance:
            'Famous for the month-long Polali Chendu (traditional leather-ball ritual sport) and annual festival celebrating agrarian and community harmony in Bantwal.',
          architecture:
            'Expansive wooden-roofed coastal temple rebuilt with intricately carved wooden pillars, copper-plated sanctum roof, and traditional entrance gopura.',
          rituals: 'Daily Devi poojas, Durga Namaskara, and traditional Chendu festival observances.',
          annualFestivals: 'Polali Annual Jathre & Chendu Utsava (March–April), Navaratri.',
          timings: '05:30 AM – 01:00 PM, 04:30 PM – 08:30 PM',
          specialPoojas: 'Durga Namaskara Pooja, Ranga Pooja, Chandika Homa.',
          imageUrl: IMG_RIVERSIDE,
          verificationStatus: 'verified',
          sourceName: 'Official Polali Temple Heritage & Wikipedia',
          sourceUrl: 'https://en.wikipedia.org/wiki/Polali_Rajarajeshwari_Temple',
          lastVerifiedAt: verifiedDate,
          isFeatured: false,
        },
        {
          slug: 'saavira-kambada-basadi-moodbidri',
          name: 'Saavira Kambada Basadi (Tribhuvana Tilaka Chudamani)',
          categoryId: getCat('jain-basadis'),
          mainDeity: 'Bhagawan Chandraprabha Tirthankara (8th Tirthankara)',
          address: 'Jainpete, Moodbidri, Dakshina Kannada, Karnataka 574227',
          villageTown: 'Moodbidri',
          taluk: 'Moodbidri',
          latitude: 13.0742,
          longitude: 74.9975,
          contactInfo: null,
          historicalBackground:
            'Constructed in 1430 CE under the patronage of local chieftain Devaraya Wodeyar during the Vijayanagara era. Moodbidri is known as "Jain Kashi of South India" for its 18 historic basadis and ancient Dhavala palm-leaf manuscripts.',
          culturalSignificance:
            'Architectural jewel of coastal Karnataka Jain heritage, famed for its 1,000 intricately sculpted granite pillars where no two pillars share an identical carved motif.',
          architecture:
            'Three-storied stone and sloped-roof Jain temple fronted by a towering 50-foot monolithic Manastambha pillar and seven grand carved mandapas.',
          rituals: 'Daily Digambara Jain Abhisheka, Jinavani prayers, and seasonal Vidhana ceremonies.',
          annualFestivals: 'Mahavir Jayanti, Paryushana Parva, and Annual Rathotsava.',
          timings: '07:00 AM – 12:30 PM, 02:30 PM – 07:00 PM',
          specialPoojas: 'Panchamrita Abhisheka, Shanti Dhara.',
          imageUrl: IMG_JAIN_BASADI,
          verificationStatus: 'verified',
          sourceName: 'Wikipedia & Karnataka Tourism Architectural Archive',
          sourceUrl: 'https://en.wikipedia.org/wiki/Saavira_Kambada_Basadi',
          lastVerifiedAt: verifiedDate,
          isFeatured: true,
        },
        {
          slug: 'dharmasthala-manjunatha-temple',
          name: 'Sri Kshetra Dharmasthala Manjunatha Swamy Temple',
          categoryId: getCat('historical-temples'),
          mainDeity: 'Lord Manjunatha Swamy (Shiva) & Dharma Daivas',
          address: 'Dharmasthala, Belthangady Taluk, Dakshina Kannada, Karnataka 574216',
          villageTown: 'Dharmasthala',
          taluk: 'Belthangady',
          latitude: 12.96,
          longitude: 75.3783,
          contactInfo: null,
          historicalBackground:
            'An 800-year-old pilgrimage institution on the banks of the Nethravathi River symbolizing religious harmony: dedicated to Lord Shiva, served by Vaishnava Madhwa priests, and administered by the hereditary Jain Pergade (Heggade) family.',
          culturalSignificance:
            'Celebrated for its four pillars of charity (Chaturvidha Dana: Anna, Vidya, Aushadha, and Abhaya) and its deep integration with the four guardian Dharma Daivas (Kalarahu, Kalarkayi, Kumaraswamy, and Kanyakumari).',
          architecture:
            'Traditional coastal temple sanctum surrounded by gold-plated outer embellishments, historic Neliyadi Beedu heritage house, and the adjoining Bahubali hill statue.',
          rituals: 'Daily Rudrabhisheka, Nitya Annadana, and traditional Dharma Daiva Nema.',
          annualFestivals: 'Laksha Deepotsava (November–December, Kartika Masa) and Maha Shivaratri.',
          timings: '06:30 AM – 02:30 PM, 05:00 PM – 08:30 PM',
          specialPoojas: 'Shata Rudrabhisheka, Sarva Seva, Laksha Deepotsava.',
          imageUrl: IMG_FESTIVAL,
          verificationStatus: 'verified',
          sourceName: 'Dakshina Kannada District Portal & Wikipedia',
          sourceUrl: 'https://en.wikipedia.org/wiki/Dharmasthala_Temple',
          lastVerifiedAt: verifiedDate,
          isFeatured: false,
        },
        {
          slug: 'kukke-subrahmanya-temple',
          name: 'Kukke Sri Subrahmanya Temple',
          categoryId: getCat('nagabana-naga-temples'),
          mainDeity: 'Lord Subrahmanya & Serpent King Vasuki',
          address: 'Subrahmanya, Kadaba Taluk, Dakshina Kannada, Karnataka 574238',
          villageTown: 'Subrahmanya',
          taluk: 'Kadaba',
          latitude: 12.6639,
          longitude: 75.6153,
          contactInfo: null,
          historicalBackground:
            'Located in the foothills of Kumara Parvata beside the Kumaradhara River, Kukke Subrahmanya is revered in Puranic tradition as the sanctuary where the divine serpent Vasuki sought protection under Lord Subrahmanya.',
          culturalSignificance:
            'One of India’s foremost Naga worship centers and pilgrimage kshetras, deeply connected to both Vedic rituals and local Western Ghats sacred ecology.',
          architecture:
            'Grand coastal courtyard temple with a silver-plated Garuda pillar (Garuda Kambha) positioned between the sanctum and devotees, framed by forested Western Ghats peaks.',
          rituals: 'Sarpa Samskara, Ashlesha Bali, Naga Pratishtha, and Panchamrita Mahabhishka.',
          annualFestivals: 'Champa Shashti (Margashira Masa / December) and Makara Sankranti.',
          timings: '06:30 AM – 01:30 PM, 03:30 PM – 08:00 PM',
          specialPoojas: 'Ashlesha Bali, Sarpa Samskara, Rathotsava Seva.',
          imageUrl: IMG_NAGABANA,
          verificationStatus: 'verified',
          sourceName: 'Wikipedia — Kukke Subramanya Temple',
          sourceUrl: 'https://en.wikipedia.org/wiki/Kukke_Subramanya_Temple',
          lastVerifiedAt: verifiedDate,
          isFeatured: false,
        },
        {
          slug: 'puttur-mahalingeshwara-temple',
          name: 'Sri Mahatobhara Mahalingeshwara Temple, Puttur',
          categoryId: getCat('historical-temples'),
          mainDeity: 'Lord Mahalingeshwara (Shiva)',
          address: 'Temple Road, Puttur, Dakshina Kannada, Karnataka 574201',
          villageTown: 'Puttur',
          taluk: 'Puttur',
          latitude: 12.7632,
          longitude: 75.2001,
          contactInfo: null,
          historicalBackground:
            'A major 12th-century Mahatobhara temple at the civic heart of Puttur, historically documented in inscriptions and celebrated for its vast temple lake (Devaramara Kere).',
          culturalSignificance:
            'Anchor of Puttur’s cultural calendar, renowned for its traditional annual ten-day Jathre, Brahma Rathotsava, and celebrated fireworks display (Puttur Bedi).',
          architecture:
            'Monumental carved stone inner sanctum, ornate wooden circumambulatory halls, wide chariot street, and adjoining sacred tank.',
          rituals: 'Daily Shiva Abhisheka, Pradosha Pooja, and annual Rathotsava.',
          annualFestivals: 'Annual Puttur Jathre (April 10–20 traditionally following solar calendar) and Shivaratri.',
          timings: '06:00 AM – 01:00 PM, 05:00 PM – 08:30 PM',
          specialPoojas: 'Rudrabhisheka, Ekadasha Rudra, Karthika Pooja.',
          imageUrl: IMG_HERO_TEMPLE,
          verificationStatus: 'verified',
          sourceName: 'Karnataka Muzrai Records & Wikipedia',
          sourceUrl: 'https://en.wikipedia.org/wiki/Puttur',
          lastVerifiedAt: verifiedDate,
          isFeatured: false,
        },
        {
          slug: 'someshwara-temple-ullal',
          name: 'Sri Somanatha Temple, Someshwara',
          categoryId: getCat('ancient-religious-sites'),
          mainDeity: 'Lord Somanatha (Shiva)',
          address: 'Someshwara Beach Road, Ullal, Dakshina Kannada, Karnataka 575022',
          villageTown: 'Someshwara, Ullal',
          taluk: 'Ullal',
          latitude: 12.7852,
          longitude: 74.8495,
          contactInfo: null,
          historicalBackground:
            'Perched on a dramatic coastal promontory overlooking the Arabian Sea and Rudra Shile rock formations, this ancient temple is associated with the Banga rulers and Queen Abbakka’s historic Ullal kingdom.',
          culturalSignificance:
            'Combines ancient Shaiva coastal heritage with Ullal’s maritime history, attracting pilgrims for seaside ritual baths and quiet sunset prayers.',
          architecture:
            'Sea-facing stone shrine built atop coastal granite boulders, with sloped Mangalore-tiled enclosures protecting the sanctum from monsoon winds.',
          rituals: 'Daily Shiva Pooja, Pradosha, and coastal Amavasya observances.',
          annualFestivals: 'Maha Shivaratri, Annual Rathotsava, and Karthika Deepotsava.',
          timings: '06:00 AM – 01:00 PM, 04:30 PM – 08:00 PM',
          specialPoojas: 'Rudrabhisheka, Bilva Archane.',
          imageUrl: IMG_RIVERSIDE,
          verificationStatus: 'verified',
          sourceName: 'Wikipedia — Someshwar, Mangalore',
          sourceUrl: 'https://en.wikipedia.org/wiki/Someshwar,_Mangalore',
          lastVerifiedAt: verifiedDate,
          isFeatured: false,
        },
        {
          slug: 'chennakeshava-temple-sullia',
          name: 'Sri Chennakeshava Temple, Sullia',
          categoryId: getCat('hindu-temples'),
          mainDeity: 'Lord Chennakeshava (Vishnu)',
          address: 'Car Street, Sullia Town, Dakshina Kannada, Karnataka 574239',
          villageTown: 'Sullia',
          taluk: 'Sullia',
          latitude: 12.5553,
          longitude: 75.3889,
          contactInfo: null,
          historicalBackground:
            'The principal historic Vaishnava temple of Sullia taluk, situated near the Payaswini river basin and serving as a centuries-old devotional center for the Kodagu–Dakshina Kannada borderlands.',
          culturalSignificance:
            'Central gathering place for Sullia’s annual Jathre, Vaishnava festivals, and regional Daiva-temple harmony traditions.',
          architecture:
            'Classic coastal Tulunadu timber-and-laterite temple compound with copper-accented roofs and a wide ratha beedi.',
          rituals: 'Daily Vishnu Sahasranama Archane, Ekadashi Pooja, and evening Deeparadhane.',
          annualFestivals: 'Annual Sullia Jathre (January) and Vaikuntha Ekadashi.',
          timings: '06:00 AM – 12:30 PM, 05:30 PM – 08:00 PM',
          specialPoojas: 'Tulabhara, Purusha Sukta Abhisheka, Ranga Pooja.',
          imageUrl: IMG_HERO_TEMPLE,
          verificationStatus: 'verified',
          sourceName: 'Dakshina Kannada District Heritage Registry',
          sourceUrl: 'https://en.wikipedia.org/wiki/Sullia',
          lastVerifiedAt: verifiedDate,
          isFeatured: false,
        },
        {
          slug: 'ullal-ullalthi-daivasthana-bhoota-kola',
          name: 'Sri Ullalthi & Panjurli Daivasthana, Ullal Region',
          categoryId: getCat('bhoota-kola-locations'),
          mainDeity: 'Sri Ullalthi Daiva & Panjurli Daiva',
          address: 'Ullal, Dakshina Kannada, Karnataka 575020',
          villageTown: 'Ullal',
          taluk: 'Ullal',
          latitude: 12.8058,
          longitude: 74.8562,
          contactInfo: null,
          historicalBackground:
            'Represents the living Tuluva Daiva Aradhane heritage of the Ullal coastal belt, honoring Ullalthi (the royal maternal Daiva) and Panjurli through annual overnight Kola and Nema rituals.',
          culturalSignificance:
            'Preserves oral Tulu paddanas, traditional ceremonial regalia (Ani, Gaggaras, brass masks), and community reconciliation traditions central to Tulunadu.',
          architecture:
            'Traditional open-courtyard Daivasthana (Sana) shaded by palms and sacred trees, with an inner sanctum housing ceremonial brass insignia and oil lamps.',
          rituals:
            'Annual Daiva Nema / Bhoota Kola with paddana recitation, temple drums (tembere), and community prasada (gandha).',
          annualFestivals: 'Seasonal Daiva Nema / Bhoota Kola (typically held between December and May; dates announced locally by gutthu elders).',
          timings: 'Open during daily lamp lighting (Sankramana & evening sandhya) and announced Nema dates',
          specialPoojas: 'Tambila, Harake offerings, Annual Nema.',
          imageUrl: IMG_DAIVASTHANA,
          verificationStatus: 'community_verified',
          sourceName: 'Tulunadu Cultural Heritage Field Notes',
          sourceUrl: null,
          lastVerifiedAt: verifiedDate,
          isFeatured: false,
        },
      ];

      const insertedTemples = await db
        .insert(temples)
        .values(verifiedTemples)
        .onConflictDoNothing()
        .returning();

      const allTemples =
        insertedTemples.length > 0 ? insertedTemples : await db.select().from(temples);
      const templeBySlug = new Map(allTemples.map((t) => [t.slug, t.id]));

      // Add curated gallery items for featured temples
      const galleryRows = [
        {
          templeId: templeBySlug.get('kadri-manjunath-temple') ?? null,
          mediaType: 'temple',
          caption: 'Main laterite courtyard, brass deepastambha, and coastal tiled sanctum at golden hour.',
          attribution: 'Tulunadu Directory Heritage Collection',
          imageUrl: IMG_HERO_TEMPLE,
        },
        {
          templeId: templeBySlug.get('kadri-manjunath-temple') ?? null,
          mediaType: 'festival',
          caption: 'Evening Deepotsava illumination and ceremonial temple chariot procession.',
          attribution: 'Tulunadu Directory Heritage Collection',
          imageUrl: IMG_FESTIVAL,
        },
        {
          templeId: templeBySlug.get('kankanady-brahma-baidarkala-garadi') ?? null,
          mediaType: 'temple',
          caption: 'Traditional Tulunadu Garodi entrance adorned with jasmine, hibiscus, and brass hanging lamps.',
          attribution: 'Tulunadu Directory Heritage Collection',
          imageUrl: IMG_DAIVASTHANA,
        },
        {
          templeId: templeBySlug.get('kudupu-ananthapadmanabha-temple') ?? null,
          mediaType: 'temple',
          caption: 'Ancient granite Naga stones sheltered under banyan canopy in the sacred Nagabana.',
          attribution: 'Tulunadu Directory Heritage Collection',
          imageUrl: IMG_NAGABANA,
        },
        {
          templeId: templeBySlug.get('saavira-kambada-basadi-moodbidri') ?? null,
          mediaType: 'historical',
          caption: 'Hand-sculpted dark granite pillars inside the 1430 CE mandapa hall at Moodbidri.',
          attribution: 'Tulunadu Directory Heritage Collection',
          imageUrl: IMG_JAIN_BASADI,
        },
        {
          templeId: templeBySlug.get('kateel-durgaparameshwari-temple') ?? null,
          mediaType: 'temple',
          caption: 'Nandini river-island shrine view at sunrise surrounded by coastal palms.',
          attribution: 'Tulunadu Directory Heritage Collection',
          imageUrl: IMG_RIVERSIDE,
        },
      ].filter((r) => r.templeId !== null);

      if (galleryRows.length > 0) {
        await db.insert(templeMedia).values(galleryRows);
      }

      // Seed verified seasonal events anchored around Dec 2026 (past, ongoing, and upcoming)
      // Explicitly includes dateVariabilityNote so no recurring Gregorian assumption is implied.
      const panchangaNote =
        'Festival dates in coastal Karnataka follow the traditional Tulu/Hindu lunar-solar Panchanga and vary each Gregorian year. Please verify final timings with the temple office.';

      const seededEvents = [
        {
          templeId: templeBySlug.get('kudroli-gokarnanatheshwara-temple') ?? null,
          title: 'Mangaluru Dasara & Navaratri Celebrations',
          category: 'Navaratri',
          startDate: '2026-10-11',
          endDate: '2026-10-20',
          startTime: '06:00',
          endTime: '22:00',
          description:
            'Annual nine-night Navaratri worship of Goddess Sharada and Navadurgas culminating in the illuminated Vijayadashami procession through Mangaluru.',
          location: 'Kudroli Sri Gokarnanatheshwara Temple, Mangaluru',
          taluk: 'Mangaluru',
          posterUrl: IMG_FESTIVAL,
          verificationStatus: 'verified',
          sourceName: 'Mangaluru Seasonal Festival Calendar (Panchanga Reference)',
          sourceUrl: 'https://en.wikipedia.org/wiki/Mangalore_Dasara',
          lastVerifiedAt: verifiedDate,
          dateVariabilityNote: panchangaNote,
        },
        {
          templeId: templeBySlug.get('dharmasthala-manjunatha-temple') ?? null,
          title: 'Dharmasthala Kartika Laksha Deepotsava',
          category: 'Deepotsava',
          startDate: '2026-12-04',
          endDate: '2026-12-08',
          startTime: '17:30',
          endTime: '22:30',
          description:
            'Annual Kartika Masa festival of one hundred thousand lamps accompanied by Sarva Dharma Sammelana, Sahitya Sammelana, and evening utsava processions.',
          location: 'Sri Kshetra Dharmasthala, Belthangady Taluk',
          taluk: 'Belthangady',
          posterUrl: IMG_FESTIVAL,
          verificationStatus: 'verified',
          sourceName: 'Dakshina Kannada Cultural Calendar',
          sourceUrl: 'https://en.wikipedia.org/wiki/Dharmasthala_Temple',
          lastVerifiedAt: verifiedDate,
          dateVariabilityNote: panchangaNote,
        },
        {
          templeId: templeBySlug.get('kukke-subrahmanya-temple') ?? null,
          title: 'Champa Shashti Mahotsava & Rathotsava',
          category: 'Annual Festivals',
          startDate: '2026-12-14',
          endDate: '2026-12-16',
          startTime: '05:30',
          endTime: '21:00',
          description:
            'Annual Margashira Shuddha Shashti festival dedicated to Lord Subrahmanya and Vasuki, featuring Brahma Rathotsava, Panchamrita Abhisheka, and evening deepotsava.',
          location: 'Kukke Sri Subrahmanya Temple, Kadaba Taluk',
          taluk: 'Kadaba',
          posterUrl: IMG_NAGABANA,
          verificationStatus: 'verified',
          sourceName: 'Dakshina Kannada Pilgrimage Calendar',
          sourceUrl: 'https://en.wikipedia.org/wiki/Kukke_Subramanya_Temple',
          lastVerifiedAt: verifiedDate,
          dateVariabilityNote: panchangaNote,
        },
        {
          templeId: templeBySlug.get('kudupu-ananthapadmanabha-temple') ?? null,
          title: 'Kudupu Subrahmanya Shashti Mahotsava',
          category: 'Special Poojas',
          startDate: '2026-12-15',
          endDate: '2026-12-15',
          startTime: '05:00',
          endTime: '21:30',
          description:
            'Major Shashti observance at Kudupu Sri Ananthapadmanabha Temple featuring morning Naga Tambila, midday Maha Annadana, and ceremonial chariot procession.',
          location: 'Kudupu, Mangaluru',
          taluk: 'Mangaluru',
          posterUrl: IMG_NAGABANA,
          verificationStatus: 'verified',
          sourceName: 'Mangaluru Temple Calendar Reference',
          sourceUrl: 'https://en.wikipedia.org/wiki/Kudupu',
          lastVerifiedAt: verifiedDate,
          dateVariabilityNote: panchangaNote,
        },
        {
          templeId: templeBySlug.get('ullal-ullalthi-daivasthana-bhoota-kola') ?? null,
          title: 'Seasonal Ullalthi & Panjurli Daiva Nema (Opening Vigil)',
          category: 'Daiva Nema',
          startDate: '2026-12-19',
          endDate: '2026-12-20',
          startTime: '19:30',
          endTime: '04:30',
          description:
            'Traditional overnight Tulunadu Daiva Nema commencing with Bhandara arrival, paddana chanting, and ceremonial Darshana.',
          location: 'Ullal Daivasthana Courtyard, Ullal Taluk',
          taluk: 'Ullal',
          posterUrl: IMG_DAIVASTHANA,
          verificationStatus: 'community_verified',
          sourceName: 'Community Seasonal Schedule Submission',
          sourceUrl: null,
          lastVerifiedAt: verifiedDate,
          dateVariabilityNote:
            'Daiva Nema and Bhoota Kola schedules are announced annually by local temple/gutthu committees. Confirm exact evening commencement locally.',
        },
        {
          templeId: templeBySlug.get('kadri-manjunath-temple') ?? null,
          title: 'Kadri Sri Manjunatha Annual Jathre Mahotsava',
          category: 'Annual Jathre',
          startDate: '2027-01-14',
          endDate: '2027-01-22',
          startTime: '06:00',
          endTime: '22:00',
          description:
            'Nine-day Makara Sankranti Jathre at Kadri Hills featuring flag hoisting (Dwajarohana), daily bali processions, Brahma Rathotsava, and concluding Avabhritha Snana.',
          location: 'Kadri Sri Manjunatha Temple, Mangaluru',
          taluk: 'Mangaluru',
          posterUrl: IMG_HERO_TEMPLE,
          verificationStatus: 'verified',
          sourceName: 'Mangaluru Annual Temple Almanac',
          sourceUrl: 'https://en.wikipedia.org/wiki/Kadri_Manjunath_Temple',
          lastVerifiedAt: verifiedDate,
          dateVariabilityNote: panchangaNote,
        },
        {
          templeId: templeBySlug.get('kankanady-brahma-baidarkala-garadi') ?? null,
          title: 'Kankanady Garodi Annual Brahma Baidarkala Nema',
          category: 'Bhoota Kola',
          startDate: '2027-01-28',
          endDate: '2027-01-30',
          startTime: '18:00',
          endTime: '05:00',
          description:
            'Annual Garodi festival and traditional Koti-Chennayya Baidarkala Nema rituals accompanied by Agelu offerings and cultural assemblies.',
          location: 'Kankanady Garodi Kshetra, Mangaluru',
          taluk: 'Mangaluru',
          posterUrl: IMG_DAIVASTHANA,
          verificationStatus: 'community_verified',
          sourceName: 'Local Garodi Committee Notice Reference',
          sourceUrl: null,
          lastVerifiedAt: verifiedDate,
          dateVariabilityNote:
            'Exact dates follow the Tulu calendar and annual Garodi committee announcement.',
        },
        {
          templeId: templeBySlug.get('saavira-kambada-basadi-moodbidri') ?? null,
          title: 'Moodbidri Chandraprabha Annual Rathotsava & Vidhana',
          category: 'Other religious and cultural events',
          startDate: '2026-12-27',
          endDate: '2026-12-28',
          startTime: '07:30',
          endTime: '19:30',
          description:
            'Sacred Digambara Jain prayer assembly, Panchamrita Abhisheka, and cultural discourse held in the historic thousand-pillar mandapa.',
          location: 'Saavira Kambada Basadi, Moodbidri',
          taluk: 'Moodbidri',
          posterUrl: IMG_JAIN_BASADI,
          verificationStatus: 'community_verified',
          sourceName: 'Moodbidri Heritage Cultural Notice',
          sourceUrl: null,
          lastVerifiedAt: verifiedDate,
          dateVariabilityNote: panchangaNote,
        },
      ];

      await db.insert(events).values(seededEvents);
      await ensureLocalMangaloreExpansion();
    } catch (error) {
      seedPromise = null;
      console.error('Seed initialization failed:', error);
      throw new Error('Failed to initialize directory data.', { cause: error });
    }
  })();

  return seedPromise;
}

export async function getCategoryBySlug(slug: string) {
  const rows = await db.select().from(categories).where(eq(categories.slug, slug)).limit(1);
  return rows[0] ?? null;
}
