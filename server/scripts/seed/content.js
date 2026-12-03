// Demo texts for seed:demo (M6-SEED): made-up reports, blog posts and community posts. No real people,
// streets numbers or phone numbers; places are only the pincodes' own districts.

/** The places seeded: one served pincode each (checked in M6 step 11). */
export const PLACES = [
  { pin: "110001", cityCode: "DL-CENTRAL-DELHI", name: "New Delhi" },
  { pin: "400001", cityCode: "MH-MUMBAI", name: "Mumbai" },
  { pin: "560001", cityCode: "KA-BENGALURU", name: "Bengaluru" },
  { pin: "600001", cityCode: "TN-CHENNAI", name: "Chennai" },
  { pin: "700001", cityCode: "WB-KOLKATA", name: "Kolkata" },
  { pin: "500001", cityCode: "TS-HYDERABAD", name: "Hyderabad" },
  { pin: "411001", cityCode: "MH-PUNE", name: "Pune" },
  { pin: "380001", cityCode: "GJ-AHMEDABAD", name: "Ahmedabad" },
  { pin: "302001", cityCode: "RJ-JAIPUR", name: "Jaipur" },
  { pin: "226001", cityCode: "UP-LUCKNOW", name: "Lucknow" },
  { pin: "462001", cityCode: "MP-BHOPAL", name: "Bhopal" },
  { pin: "781001", cityCode: "AS-KAMRUP", name: "Guwahati" },
  { pin: "682011", cityCode: "KL-ERNAKULAM", name: "Kochi" },
  { pin: "160017", cityCode: "CH-CHANDIGARH", name: "Chandigarh" },
  // `escalated`: its overdue ticket has gone all the way to the Punjab desk (M7-STATE).
  { pin: "144401", cityCode: "PB-KAPURTHALA", name: "Phagwara", escalated: true },
];

/** M6-AREA showcase: Mumbai's potholes in 400001 go to Roads South instead of the city's Roads. */
export const AREA_DEPARTMENT = {
  cityCode: "MH-MUMBAI",
  code: "ROADS_S",
  name: "Roads South",
  areas: [{ category: "pothole", pincodes: ["400001"] }],
};

export const CITIZENS = [
  "Asha Rao",
  "Ravi Kumar",
  "Meera Iyer",
  "Arjun Mehta",
  "Fatima Shaikh",
  "Gurpreet Kaur",
  "Sanjay Das",
  "Lakshmi Nair",
  "Imran Khan",
  "Priya Sharma",
  "Rohan Joshi",
  "Anita Bose",
  "Vikram Singh",
  "Neha Gupta",
  "Joseph Thomas",
  "Kavya Reddy",
  "Harsh Patel",
  "Sneha Kulkarni",
  "Manoj Verma",
  "Zoya Ali",
];

/** Two reports per category; a place picks by its index so neighbours differ. */
export const REPORTS = {
  pothole: [
    [
      "Deep pothole near the bus stop",
      "A deep pothole has opened near the bus stop. Two-wheelers swerve around it, and it fills with water when it rains.",
    ],
    ["सड़क में बड़ा गड्ढा", "मुख्य सड़क पर बड़ा गड्ढा है। रात में दिखता नहीं और दोपहिया वाहन फिसल जाते हैं।"],
  ],
  garbage: [
    [
      "Garbage not collected for a week",
      "The bin at the corner has overflowed for a week. Dogs spread the waste across the lane every night.",
    ],
    [
      "Waste dumped beside the market",
      "Shops dump their waste on the footpath beside the market. The smell is bad and people walk on the road.",
    ],
  ],
  streetlight: [
    [
      "Street light out on the main road",
      "The street light outside the school has been off for ten days. The stretch is completely dark after 7 pm.",
    ],
    [
      "Lamp flickering all night",
      "The lamp at the lane entrance flickers on and off all night. Water seems to have got inside it.",
    ],
  ],
  water_leak: [
    [
      "Water pipe leaking on the road",
      "A pipe under the road is leaking. Clean water runs down the street all day and the road surface is breaking.",
    ],
    [
      "पाइपलाइन से पानी बह रहा है",
      "गली में पाइपलाइन फटी है, सुबह से पानी बह रहा है और सड़क पर कीचड़ हो गया है।",
    ],
  ],
  drainage: [
    [
      "Drain blocked and overflowing",
      "The roadside drain is blocked with plastic. After rain the water stands on the road for hours.",
    ],
    [
      "Drain cover missing",
      "The drain cover near the crossing is missing. It is a danger to anyone walking at night.",
    ],
  ],
  other: [
    [
      "Fallen tree blocking the footpath",
      "A tree fell in last night's storm and blocks the footpath. People have to walk on the road.",
    ],
    [
      "Broken footpath tiles",
      "The footpath tiles are broken and piled up after repair work stopped halfway. Elderly people trip here.",
    ],
  ],
};

export const NOTES = {
  assigned: "Crew booked for the next working day.",
  hold: "Waiting for the water board to close the main line first.",
  rejected: "This road belongs to the cantonment board; we have passed it on.",
  reopened: "It was patched but broke again after two days of rain.",
};

/** 8 posts (M4-SCOPE): India by the super admin, a state by its officer, a pincode by its city admin. */
export const BLOG = [
  {
    slug: "how-to-report-a-problem-well",
    tags: ["guide"],
    scope: "india",
    cover: "cover_report_well",
    title: "How to report a problem well",
    excerpt: "A clear photo, the exact spot and one honest line get your problem fixed faster.",
    body: "Most reports that wait longest miss one of three things.\n\n## Put the pin on the exact spot\nOpen the map, zoom in and move the pin onto the problem itself, not your house.\n\n## Add a photo that shows the size\nStand back a little so the crew can see how big it is and what is around it.\n\n## Say what is wrong in one line\nFor example: the pothole is two feet wide and fills with water.\n\nThat is all the department needs to send the right crew.",
    alt: "A wet road after monsoon rain, lined with street lamps and tall trees",
  },
  {
    slug: "what-the-deadline-on-your-ticket-means",
    tags: ["guide"],
    scope: "india",
    cover: "cover_deadline",
    title: "What the deadline on your ticket means",
    excerpt:
      "Every ticket gets a fix-by time. Here is how it is set and what happens if it passes.",
    body: "When you report, your city's department gets a fix-by time for that kind of problem.\n\n## Green, yellow, red\nGreen means on time. Yellow means three quarters of the time is used. Red means it is overdue.\n\n## When it goes red\nThe head of the department is told at once, the city office a day later, and the state after two more days.\n\n## On hold\nIf work waits on another body, the clock pauses and the ticket says why.",
    alt: "Monsoon clouds over the Mumbai skyline seen from a highway",
  },
  {
    slug: "punjab-keep-the-drains-clear-this-monsoon",
    tags: ["drainage", "guide"],
    scope: "state",
    stateCode: "PB",
    cover: "cover_punjab_drains",
    title: "Punjab: keep the drains clear this monsoon",
    excerpt: "Blocked roadside drains flood streets within an hour of rain. Report them early.",
    body: "Plastic and silt block roadside drains long before the first heavy rain.\n\n## Report before it floods\nA blocked drain reported in June is cleared before July's rain.\n\n## What to send\nA photo of the blocked stretch and the pin at its lowest point, where water collects.",
    alt: "A grassy roadside drain beside a highway",
    // M7-EMBED: a drain report from the demo data, shown live inside the post.
    ticket: { key: "demo-144401-1", intro: "Here is a drain report from Phagwara you can follow:" },
    poll: {
      question: "What goes wrong with the drain on your street?",
      options: [
        "It is blocked with plastic",
        "Its cover is broken or missing",
        "It floods after rain",
      ],
    },
  },
  {
    slug: "maharashtra-pothole-season",
    tags: ["pothole", "update"],
    scope: "state",
    stateCode: "MH",
    cover: "cover_maharashtra_potholes",
    title: "Maharashtra: pothole season is here",
    excerpt: "Rain opens potholes fast. One report per pothole helps the crews plan.",
    body: "Every monsoon the same stretches break first.\n\n## Support instead of repeating\nIf someone already reported it, tap Support. One ticket with many supporters moves faster than ten copies.\n\n## Stay clear\nA pothole full of water can be deeper than it looks.",
    alt: "An orange evening sky over the Mumbai skyline",
  },
  {
    slug: "kerala-sort-your-waste",
    tags: ["garbage", "guide"],
    scope: "state",
    stateCode: "KL",
    cover: "cover_kerala_waste",
    title: "Kerala: sort your waste at home",
    excerpt: "Wet and dry waste in separate bins keeps canals and drains clean.",
    body: "Canals clog when mixed waste is thrown in them.\n\n## Two bins\nWet waste for compost, dry waste for collection.\n\n## Report dumping\nIf waste is dumped beside a canal, report it under Garbage with a photo.",
    alt: "A canal in Fort Kochi with a moored boat and houses on its bank",
  },
  {
    slug: "phagwara-new-street-lights-on-banga-road",
    tags: ["streetlight", "announcement"],
    scope: "pincode",
    pincode: "144401",
    stateCode: "PB",
    cover: "cover_pincode",
    title: "Phagwara: report dark streets on Banga Road",
    excerpt: "The city is replacing old lamps. Tell us where it is still dark.",
    body: "The Electrical department is replacing old lamps along Banga Road this month.\n\nIf your lane is still dark after the work, report it under Streetlight with a pin on the dark pole.",
    alt: "Monsoon clouds at sunset over a river with fishing boats",
  },
  {
    slug: "mumbai-fort-potholes-go-to-roads-south",
    tags: ["pothole", "update"],
    scope: "pincode",
    pincode: "400001",
    stateCode: "MH",
    cover: "cover_maharashtra_potholes",
    title: "Fort area: potholes now go to Roads South",
    excerpt: "Pothole reports in 400001 now reach the Roads South team directly.",
    body: "From this month, pothole reports in 400001 go straight to the Roads South team, which works only in this area.\n\nNothing changes for you: report as before and track your ticket.",
    alt: "An orange evening sky over the Mumbai skyline",
  },
  {
    slug: "delhi-report-water-leaks-early",
    tags: ["water_leak", "guide"],
    scope: "pincode",
    pincode: "110001",
    stateCode: "DL",
    cover: "cover_deadline",
    title: "Connaught Place: report water leaks early",
    excerpt: "A small leak under the road becomes a cave-in. Report it the day you see it.",
    body: "Water leaking under a road washes the soil away until the surface gives way.\n\nIf you see clean water running in the street with no rain, report it under Water leak.",
    alt: "Monsoon clouds over a city skyline seen from a highway",
  },
];

/** Two community posts per place, each with one or two replies. */
export const POSTS = [
  [
    "Anyone else without water since morning?",
    "No water in our block since 7 am. Is it the whole area or just us?",
    ["Same here, two streets away.", "The water board said it will be back by evening."],
  ],
  [
    "Thank you to the street light team",
    "The light outside the park works again after one day. Thanks to whoever fixed it so fast.",
    ["Ours was fixed too!"],
  ],
  [
    "Dog bite near the school gate",
    "Please be careful near the school gate in the morning, a stray dog bit a boy yesterday.",
    ["Reported it to the city office as well."],
  ],
  [
    "Cleanliness drive this Sunday",
    "We are cleaning the market lane on Sunday at 8 am. Bring gloves if you can.",
    ["Count me in.", "I will bring bags."],
  ],
];

/** The post the seed hides with three flags, so the moderation queue has work (Delhi only). */
export const FLAGGED_POST = [
  "Cheap repairs, call now",
  "Best road repair at lowest price, message me for rates today.",
];
