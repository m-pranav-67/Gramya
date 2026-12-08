export type Order = {
  id: string;
  buyer: string;
  title: string;
  quantity: number;
  value: number;
  due: string;
  status: "In production" | "Planning" | "Quality check" | "Ready to ship";
  risk: "Low" | "Medium" | "High";
  progress: number;
};

export type Artisan = {
  id: string;
  name: string;
  cluster: string;
  skill: string;
  units: number;
  earnings: number;
  initials: string;
};

export type Material = {
  id: string;
  name: string;
  category: string;
  unit: string;
  available: number;
  reserved: number;
  reorder: number;
  supplier: string;
  price: number;
};

export const clusters = [
  { name: "All clusters", location: "Tamil Nadu" },
  { name: "Madurai Collective", location: "Madurai, TN" },
  { name: "Thanjavur Makers", location: "Thanjavur, TN" },
  { name: "Dindigul Weavers", location: "Dindigul, TN" },
];

export const orders: Order[] = [
  {
    id: "GR-2408",
    buyer: "Aster & Co.",
    title: "Harvest Moon — custom gift hamper",
    quantity: 1000,
    value: 1840000,
    due: "23 Dec 2026",
    status: "Planning",
    risk: "Medium",
    progress: 0,
  },
  {
    id: "GR-2407",
    buyer: "Infosys",
    title: "New beginnings welcome kits",
    quantity: 450,
    value: 742500,
    due: "18 Dec 2026",
    status: "In production",
    risk: "Low",
    progress: 68,
  },
  {
    id: "GR-2406",
    buyer: "Tata Consumer",
    title: "Earth first festive boxes",
    quantity: 800,
    value: 1360000,
    due: "20 Dec 2026",
    status: "In production",
    risk: "High",
    progress: 42,
  },
  {
    id: "GR-2405",
    buyer: "Razorpay",
    title: "People & planet desk sets",
    quantity: 250,
    value: 312500,
    due: "14 Dec 2026",
    status: "Quality check",
    risk: "Low",
    progress: 92,
  },
  {
    id: "GR-2404",
    buyer: "The Good Cart",
    title: "Little rituals — Diwali edition",
    quantity: 600,
    value: 918000,
    due: "12 Dec 2026",
    status: "Ready to ship",
    risk: "Low",
    progress: 100,
  },
  {
    id: "GR-2403",
    buyer: "Aster & Co.",
    title: "Grounded desk accessories",
    quantity: 320,
    value: 416000,
    due: "09 Dec 2026",
    status: "In production",
    risk: "High",
    progress: 54,
  },
  {
    id: "GR-2402",
    buyer: "Infosys",
    title: "Roots onboarding collection",
    quantity: 180,
    value: 261000,
    due: "08 Dec 2026",
    status: "Quality check",
    risk: "Medium",
    progress: 86,
  },
  {
    id: "GR-2401",
    buyer: "Mango Leaf Hotels",
    title: "A welcome from the south",
    quantity: 120,
    value: 198000,
    due: "06 Dec 2026",
    status: "Ready to ship",
    risk: "Low",
    progress: 100,
  },
];

const artisanNames = [
  "Meenakshi P.", "Kalaivani R.", "Lakshmi S.", "Revathi M.", "Selvi K.",
  "Saraswathi N.", "Muthulakshmi A.", "Jayanthi V.", "Parvathi T.", "Dhanalakshmi B.",
  "Kavitha G.", "Vijayalakshmi C.", "Radha P.", "Amudha R.", "Sangeetha M.",
  "Karpagam S.", "Thenmozhi K.", "Malliga N.", "Chitra A.", "Bhuvana V.",
  "Vasantha T.", "Indirani B.", "Pechiamma G.", "Pavithra C.", "Nirmala P.",
  "Uma R.", "Geetha M.", "Anjali S.", "Sivagami K.", "Devi N.",
];
const artisanClusters = ["Madurai Collective", "Thanjavur Makers", "Dindigul Weavers"];
const artisanSkills = ["Coconut craft", "Terracotta", "Banana fibre", "Palm weaving"];

export const artisans: Artisan[] = artisanNames.map((name, index) => ({
  id: `ART-${String(121 + index).padStart(3, "0")}`,
  name,
  cluster: artisanClusters[index % artisanClusters.length],
  skill: artisanSkills[index % artisanSkills.length],
  units: 18 + ((index * 7) % 35),
  earnings: 4800 + ((index * 137) % 7400),
  initials: name
    .split(" ")
    .slice(0, 2)
    .map((part) => part.replace(".", "")[0])
    .join(""),
}));
export const totalArtisanEarnings = artisans.reduce((total, artisan) => total + artisan.earnings, 0);

export const materials: Material[] = [
  { id: "MAT-001", name: "Coconut shell blanks", category: "Natural fibre", unit: "pieces", available: 680, reserved: 240, reorder: 900, supplier: "Muthu Naturals", price: 18 },
  { id: "MAT-002", name: "Banana fibre cord", category: "Natural fibre", unit: "kg", available: 42, reserved: 18, reorder: 50, supplier: "Vaigai Co-op", price: 240 },
  { id: "MAT-003", name: "Recycled kraft box", category: "Packaging", unit: "pieces", available: 1160, reserved: 620, reorder: 500, supplier: "Paperworks South", price: 42 },
  { id: "MAT-004", name: "Cotton drawstring pouch", category: "Packaging", unit: "pieces", available: 380, reserved: 180, reorder: 400, supplier: "Dindigul Looms", price: 36 },
  { id: "MAT-005", name: "Terracotta tea light", category: "Clay", unit: "pieces", available: 940, reserved: 300, reorder: 450, supplier: "Azhagar Pottery", price: 28 },
  { id: "MAT-006", name: "Natural jute ribbon", category: "Packaging", unit: "metres", available: 210, reserved: 110, reorder: 200, supplier: "Vaigai Co-op", price: 12 },
  { id: "MAT-007", name: "Handmade palm tray", category: "Palm craft", unit: "pieces", available: 288, reserved: 190, reorder: 350, supplier: "Thanjavur Palm Guild", price: 64 },
  { id: "MAT-008", name: "Plantable seed card", category: "Paper", unit: "pieces", available: 1400, reserved: 500, reorder: 600, supplier: "Paperworks South", price: 8 },
  { id: "MAT-009", name: "Terracotta clay", category: "Clay", unit: "kg", available: 180, reserved: 42, reorder: 100, supplier: "Azhagar Pottery", price: 32 },
  { id: "MAT-010", name: "Natural indigo dye", category: "Dye", unit: "litres", available: 26, reserved: 8, reorder: 20, supplier: "Vaigai Co-op", price: 180 },
  { id: "MAT-011", name: "Handloom cotton thread", category: "Textile", unit: "cones", available: 96, reserved: 30, reorder: 40, supplier: "Dindigul Looms", price: 78 },
  { id: "MAT-012", name: "Bamboo support slats", category: "Natural fibre", unit: "pieces", available: 520, reserved: 120, reorder: 300, supplier: "Muthu Naturals", price: 14 },
  { id: "MAT-013", name: "Recycled tissue wrap", category: "Packaging", unit: "sheets", available: 2200, reserved: 800, reorder: 900, supplier: "Paperworks South", price: 3 },
  { id: "MAT-014", name: "Unbleached cotton tape", category: "Textile", unit: "metres", available: 340, reserved: 80, reorder: 180, supplier: "Dindigul Looms", price: 9 },
  { id: "MAT-015", name: "Palm leaf weaving strips", category: "Palm craft", unit: "bundles", available: 74, reserved: 20, reorder: 45, supplier: "Thanjavur Palm Guild", price: 95 },
  { id: "MAT-016", name: "Natural beeswax polish", category: "Finishing", unit: "kg", available: 18, reserved: 4, reorder: 12, supplier: "Muthu Naturals", price: 260 },
  { id: "MAT-017", name: "Kraft paper sleeve", category: "Packaging", unit: "pieces", available: 1250, reserved: 400, reorder: 700, supplier: "Paperworks South", price: 11 },
  { id: "MAT-018", name: "Jute twine", category: "Natural fibre", unit: "rolls", available: 62, reserved: 15, reorder: 30, supplier: "Vaigai Co-op", price: 48 },
];

export const flagshipRequirements = [
  { name: "Coconut shell blanks", need: 2000, onHand: 680, unit: "pieces" },
  { name: "Banana fibre cord", need: 80, onHand: 42, unit: "kg" },
  { name: "Recycled kraft box", need: 1000, onHand: 1160, unit: "pieces" },
  { name: "Cotton drawstring pouch", need: 1000, onHand: 380, unit: "pieces" },
  { name: "Terracotta tea light", need: 2000, onHand: 940, unit: "pieces" },
];

export const products = [
  { id: "PRD-01", name: "Coconut shell diya set", category: "Coconut craft", price: 420, capacity: 45, color: "#b7834e" },
  { id: "PRD-02", name: "Banana fibre desk basket", category: "Banana fibre", price: 680, capacity: 28, color: "#91a17d" },
  { id: "PRD-03", name: "Terracotta tea light pair", category: "Terracotta", price: 360, capacity: 60, color: "#c77b55" },
  { id: "PRD-04", name: "Palm-leaf serving tray", category: "Palm weaving", price: 540, capacity: 32, color: "#b4a274" },
  { id: "PRD-05", name: "Handwoven cotton pouch", category: "Textile", price: 280, capacity: 70, color: "#789087" },
  { id: "PRD-06", name: "Coconut shell planter", category: "Coconut craft", price: 490, capacity: 38, color: "#697d5d" },
  { id: "PRD-07", name: "Palm-fibre coasters", category: "Palm weaving", price: 320, capacity: 55, color: "#b9946e" },
  { id: "PRD-08", name: "Seed-paper greeting card", category: "Paper", price: 90, capacity: 100, color: "#a7ad8a" },
];

export const weeklyProduction = [
  { day: "Mon", planned: 680, actual: 612 },
  { day: "Tue", planned: 760, actual: 708 },
  { day: "Wed", planned: 720, actual: 745 },
  { day: "Thu", planned: 840, actual: 786 },
  { day: "Fri", planned: 900, actual: 822 },
  { day: "Sat", planned: 620, actual: 0 },
  { day: "Sun", planned: 0, actual: 0 },
];

export const clusterPerformance = [
  { name: "Madurai", capacity: 82, units: 6840, color: "#174d3a" },
  { name: "Thanjavur", capacity: 68, units: 5120, color: "#6d8b72" },
  { name: "Dindigul", capacity: 56, units: 3980, color: "#c77b55" },
];

export const activity = [
  { initials: "KS", person: "Kalaivani S.", action: "completed 24 coconut diya sets", time: "12 min ago", color: "sage" },
  { initials: "QM", person: "Quality team", action: "approved batch BT-089 · 96 units", time: "38 min ago", color: "terracotta" },
  { initials: "PO", person: "Procurement", action: "request PR-041 sent for approval", time: "1 hr ago", color: "sand" },
  { initials: "AS", person: "Aster & Co.", action: "updated packaging requirements", time: "2 hrs ago", color: "lavender" },
];

export const formatINR = (amount: number, compact = false) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
    notation: compact ? "compact" : "standard",
  }).format(amount);

export const formatNumber = (amount: number) =>
  new Intl.NumberFormat("en-IN").format(amount);

export const readStoredOrders = (): Order[] => {
  try {
    const stored = localStorage.getItem("gramya.orders");
    return stored ? (JSON.parse(stored) as Order[]) : orders;
  } catch (error) {
    console.error("Could not load saved orders.", error);
    return orders;
  }
};

export const saveOrders = (nextOrders: Order[]) => {
  try {
    localStorage.setItem("gramya.orders", JSON.stringify(nextOrders));
  } catch (error) {
    console.error("Could not save orders.", error);
    throw new Error("Changes could not be saved in this browser.");
  }
};
