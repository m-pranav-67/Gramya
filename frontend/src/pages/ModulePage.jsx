import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowRight, ArrowUpDown, Boxes, Check, ClipboardCheck, Download, Plus, RefreshCw, Search, Users, X } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { PageHeader, Panel, StatusBadge } from "../components/ui";
import { useToast } from "../components/Toast";
import { v1Api } from "../api/v1Client";
import { exportToExcel } from "../utils/excelExport";
import { activity, artisans, clusterPerformance, formatINR, formatNumber, flagshipRequirements, materials, products, readStoredOrders, totalArtisanEarnings, } from "../data/mockData";
const moduleLabels = {
    customers: { title: "Customers & buyers", description: "Corporate relationships, order history and buyer preferences.", category: "Business", action: "Add buyer" },
    "production-planning": { title: "Production planning", description: "Translate approved feasibility plans into a coordinated cluster schedule.", category: "Intelligence", action: "View task allocation" },
    capacity: { title: "Capacity optimisation", description: "Compare available artisan capacity and skill coverage across clusters.", category: "Intelligence", action: "Export capacity plan" },
    artisans: { title: "Artisan management", description: "A directory of the people and skills behind every handcrafted product.", category: "Operations", action: "Add artisan" },
    clusters: { title: "Artisan clusters", description: "Production collectives, local capacity and skill coverage.", category: "Operations", action: "Add cluster" },
    tasks: { title: "Task allocation", description: "Review production assignments and artisan workloads.", category: "Operations", action: "Create task" },
    tracking: { title: "Production tracking", description: "Follow order progress from allocation to approved units.", category: "Operations", action: "Update production" },
    quality: { title: "Quality control", description: "Human-led inspection, rework and approval records.", category: "Operations", action: "Record inspection" },
    attendance: { title: "Attendance & work logs", description: "Daily participation and production activity across collectives.", category: "Operations", action: "Mark attendance" },
    products: { title: "Products & BOM", description: "Handcrafted product catalogue and material requirements.", category: "Supply chain", action: "Add product" },
    bom: { title: "Bill of materials", description: "Product material recipes and unit cost breakdowns.", category: "Supply chain", action: "Add BOM" },
    inventory: { title: "Inventory", description: "Available, reserved and reorder-level materials across the network.", category: "Supply chain", action: "Export inventory" },
    procurement: { title: "Procurement", description: "BOM-driven purchase requests and supplier fulfilment.", category: "Supply chain", action: "Create purchase request" },
    suppliers: { title: "Suppliers", description: "Local sourcing partners and expected material lead times.", category: "Supply chain", action: "Add supplier" },
    earnings: { title: "Artisan earnings", description: "Transparent piece-rate estimates and artisan compensation.", category: "Finance", action: "Export earnings" },
    payments: { title: "Payments", description: "Review, approve and track artisan payment batches.", category: "Finance", action: "Approve payments" },
    batches: { title: "Production batches", description: "Trace orders, materials, artisans and quality checks by batch.", category: "Traceability", action: "Create batch" },
    dispatch: { title: "Dispatch & fulfilment", description: "Track packing, carrier hand-off and delivery milestones.", category: "Traceability", action: "Prepare dispatch" },
    impact: { title: "Artisan impact passport", description: "Share verified artisan and batch context with corporate buyers.", category: "Traceability", action: "Open public passport" },
    sustainability: { title: "Sustainability reports", description: "Clearly labelled operational, estimated and verified impact measures.", category: "Traceability", action: "Export report" },
    users: { title: "User management", description: "People who can access GRAMYA and their assigned workspace.", category: "Administration", action: "Invite user" },
    roles: { title: "Roles & permissions", description: "Role-based access boundaries for operational workflows.", category: "Administration", action: "Review permissions" },
    audit: { title: "Audit logs", description: "A transparent record of significant demo environment activity.", category: "Administration", action: "Export audit log" },
    settings: { title: "Settings", description: "Workspace preferences, notifications and platform configuration.", category: "Administration", action: "Save settings" },
};
const savedPlan = () => {
    try {
        return JSON.parse(localStorage.getItem("gramya.approvedPlan") ?? "null");
    }
    catch (error) {
        console.error("Could not read the approved demo plan.", error);
        return null;
    }
};
const savedAction = (key) => {
    try {
        return localStorage.getItem(key) === "true";
    }
    catch (error) {
        console.error(`Could not load demo state "${key}".`, error);
        return false;
    }
};
const recordAction = (key) => {
    try {
        localStorage.setItem(key, "true");
        return true;
    }
    catch (error) {
        console.error(`Could not save demo state "${key}".`, error);
        return false;
    }
};
function readStoredArray(key) {
    try {
        const stored = localStorage.getItem(key);
        return stored ? JSON.parse(stored) : [];
    }
    catch (error) {
        console.error(`Could not load demo records "${key}".`, error);
        return [];
    }
}
function createRows(moduleId, orders) {
    switch (moduleId) {
        case "customers":
            return [...new Set(orders.map((order) => order.buyer))].map((name, index) => {
                const buyerOrders = orders.filter((order) => order.buyer === name);
                return { Buyer: name, "Active orders": buyerOrders.length, "Committed value": formatINR(buyerOrders.reduce((sum, order) => sum + order.value, 0)), "Last order": buyerOrders[0]?.id ?? "—", Status: index < 4 ? "Active" : "Prospect" };
            });
        case "production-planning": {
            const approval = savedPlan();
            return orders.filter((order) => order.status === "In production" || order.id === approval?.orderId).map((order) => ({ Order: order.id, Product: order.title, Cluster: order.id === "GR-2408" ? "3 clusters" : "Madurai Collective", "Planned units": order.quantity, "Target date": order.due, Progress: `${order.progress}%`, Status: order.status }));
        }
        case "capacity":
            return clusterPerformance.map((cluster) => ({ Cluster: `${cluster.name} Collective`, Location: cluster.name === "Madurai" ? "Madurai, TN" : cluster.name === "Thanjavur" ? "Thanjavur, TN" : "Dindigul, TN", Artisans: cluster.name === "Madurai" ? 12 : cluster.name === "Thanjavur" ? 10 : 8, "Monthly units": formatNumber(cluster.units), Utilisation: `${cluster.capacity}%`, Status: cluster.capacity > 80 ? "Busy" : "Available" }));
        case "artisans":
            return artisans.map((artisan) => ({ ID: artisan.id, Artisan: artisan.name, Cluster: artisan.cluster, Skill: artisan.skill, "Units this month": artisan.units, "Estimated earnings": formatINR(artisan.earnings), Attendance: "Present" }));
        case "clusters":
            return clusterPerformance.map((cluster) => ({ Cluster: `${cluster.name} Collective`, Location: cluster.name === "Madurai" ? "Madurai, Tamil Nadu" : cluster.name === "Thanjavur" ? "Thanjavur, Tamil Nadu" : "Dindigul, Tamil Nadu", Artisans: cluster.name === "Madurai" ? 12 : cluster.name === "Thanjavur" ? 10 : 8, Skills: cluster.name === "Madurai" ? "Coconut craft, Terracotta" : cluster.name === "Thanjavur" ? "Palm weaving, Assembly" : "Banana fibre, Textile", Utilisation: `${cluster.capacity}%`, Status: "Active" }));
        case "tasks": {
            const allocated = readStoredArray("gramya.productionTasks");
            return [
                { Task: "TSK-0821", Order: "GR-2407", Product: "Welcome kit assembly", Artisan: "Kalaivani R.", Cluster: "Madurai Collective", Units: 32, Due: "12 Dec 2026", Status: "In progress" },
                { Task: "TSK-0822", Order: "GR-2406", Product: "Earth first box", Artisan: "Meenakshi P.", Cluster: "Thanjavur Makers", Units: 24, Due: "13 Dec 2026", Status: "In progress" },
                { Task: "TSK-0823", Order: "GR-2408", Product: "Coconut diya set", Artisan: "Saraswathi N.", Cluster: "Madurai Collective", Units: 36, Due: "18 Dec 2026", Status: "Ready to assign" },
                { Task: "TSK-0824", Order: "GR-2408", Product: "Palm tray", Artisan: "Revathi M.", Cluster: "Thanjavur Makers", Units: 28, Due: "19 Dec 2026", Status: "Ready to assign" },
                { Task: "TSK-0825", Order: "GR-2405", Product: "Desk set finishing", Artisan: "Lakshmi S.", Cluster: "Dindigul Weavers", Units: 18, Due: "10 Dec 2026", Status: "Quality check" },
                ...allocated.map((task) => ({ Task: task.id, Order: task.orderId, Product: task.product, Artisan: `${task.artisans} artisans · unassigned`, Cluster: task.cluster, Units: task.units, Due: task.due, Status: "Ready to assign" })),
            ];
        }
        case "tracking":
            return orders.map((order) => ({ Order: order.id, Buyer: order.buyer, Product: order.title, Quantity: order.quantity, "Production progress": `${order.progress}%`, "Quality status": order.progress > 80 ? "Inspection pending" : "In production", Status: order.status }));
        case "quality": {
            const inspectionRecorded = savedAction("gramya.inspection.recorded");
            return [
                { Inspection: "QC-0189", Batch: "BT-089", Product: "Coconut shell diya set", Cluster: "Madurai Collective", Units: 96, Inspector: "Saraswathi N.", Status: "Approved" },
                { Inspection: "QC-0188", Batch: "BT-088", Product: "Banana fibre basket", Cluster: "Dindigul Weavers", Units: 42, Inspector: "Saraswathi N.", Status: "Rework" },
                { Inspection: "QC-0187", Batch: "BT-087", Product: "Terracotta tea lights", Cluster: "Thanjavur Makers", Units: 120, Inspector: "Kalaivani R.", Status: inspectionRecorded ? "Approved" : "Pending" },
                { Inspection: "QC-0186", Batch: "BT-086", Product: "Palm-leaf tray", Cluster: "Thanjavur Makers", Units: 64, Inspector: "Kalaivani R.", Status: "Approved" },
            ];
        }
        case "attendance": {
            const attendanceRecorded = savedAction("gramya.attendance.recorded");
            return artisans.slice(0, 12).map((artisan, index) => ({ Artisan: artisan.name, ID: artisan.id, Cluster: artisan.cluster, CheckIn: index % 4 === 0 ? "08:42 AM" : "08:15 AM", "Hours logged": `${7 + index % 3}.${index % 2 ? "5" : "0"} hrs`, "Units completed": artisan.units, Status: index === 8 && !attendanceRecorded ? "Absent" : "Present" }));
        }
        case "products":
            return products.map((product) => ({ SKU: product.id, Product: product.name, Category: product.category, "Selling price": formatINR(product.price), "Daily capacity": `${product.capacity} units`, "BOM version": "v2.1", Status: "Active" }));
        case "inventory":
            return materials.map((material) => ({ ID: material.id, Material: material.name, Category: material.category, Available: `${material.available} ${material.unit}`, Reserved: `${material.reserved} ${material.unit}`, "Reorder at": `${material.reorder} ${material.unit}`, Supplier: material.supplier, Status: material.available < material.reorder ? "Low stock" : "In stock" }));
        case "procurement": {
            const savedRequest = (() => {
                try {
                    return JSON.parse(localStorage.getItem("gramya.purchaseRequest") ?? "null");
                }
                catch (error) {
                    console.error("Could not load the saved purchase request.", error);
                    return null;
                }
            })();
            const currentPlan = savedPlan();
            const targetOrder = orders.find((order) => order.id === currentPlan?.orderId)
                ?? orders.find((order) => order.id === "GR-2408");
            const quantityScale = (targetOrder?.quantity ?? 1000) / 1000;
            const suggestions = flagshipRequirements.map((requirement) => {
                const material = materials.find((item) => item.name === requirement.name);
                const freeStock = Math.max(0, (material?.available ?? 0) - (material?.reserved ?? 0));
                const required = Math.ceil(requirement.need * quantityScale);
                const quantity = Math.max(0, required - freeStock);
                return { requirement, material, quantity };
            }).filter((item) => item.quantity > 0);
            return [
                ...suggestions.map(({ requirement, material, quantity }, index) => ({ Request: `SUG-${String(index + 1).padStart(2, "0")}`, Material: requirement.name, Supplier: material?.supplier ?? "Supplier needed", "Suggested qty": `${quantity} ${requirement.unit}`, "Est. cost": formatINR(quantity * (material?.price ?? 0)), "Lead time": "3 days", Status: "Suggested" })),
                ...(savedRequest ? [{ Request: savedRequest.id, Material: savedRequest.materials.join(", "), Supplier: "Multiple suppliers", "Suggested qty": "Review request", "Est. cost": "To be confirmed", "Lead time": "3 days", Status: savedRequest.status }] : []),
            ];
        }
        case "suppliers":
            return [...new Set(materials.map((material) => material.supplier))].map((supplier, index) => ({ Supplier: supplier, Category: index % 2 === 0 ? "Natural materials" : "Sustainable packaging", "Materials supplied": materials.filter((material) => material.supplier === supplier).length, Location: ["Madurai, TN", "Dindigul, TN", "Thanjavur, TN", "Coimbatore, TN"][index % 4], "Typical lead time": `${2 + index % 3} days`, Status: "Active" }));
        case "earnings":
            return artisans.slice(0, 16).map((artisan, index) => ({ Artisan: artisan.name, Cluster: artisan.cluster, Task: `TSK-${821 + index}`, "Approved units": artisan.units, "Piece rate": formatINR(120 + index % 5 * 20), "Gross earnings": formatINR(artisan.earnings), Status: index % 3 === 0 ? "Pending review" : "Approved" }));
        case "payments": {
            const batchApproved = savedAction("gramya.payments.approved");
            return artisans.slice(0, 12).map((artisan, index) => ({ Payment: `PAY-${String(251 + index).padStart(3, "0")}`, Artisan: artisan.name, Task: `TSK-${821 + index}`, "Approved quantity": artisan.units, "Net payable": formatINR(artisan.earnings), Method: index % 2 ? "UPI transfer" : "Bank transfer", Status: index % 3 === 0 && !batchApproved ? "Pending approval" : batchApproved && index % 3 === 0 ? "Approved" : "Paid" }));
        }
        case "batches":
            return [
                { Batch: "BT-089", Order: "GR-2407", Product: "Coconut shell diya set", Cluster: "Madurai Collective", Artisans: 12, "Approved units": 96, "Production date": "06 Dec 2026", Status: "Quality approved" },
                { Batch: "BT-088", Order: "GR-2406", Product: "Banana fibre desk basket", Cluster: "Dindigul Weavers", Artisans: 8, "Approved units": 42, "Production date": "05 Dec 2026", Status: "Rework" },
                { Batch: "BT-087", Order: "GR-2405", Product: "Terracotta tea light pair", Cluster: "Thanjavur Makers", Artisans: 10, "Approved units": 120, "Production date": "04 Dec 2026", Status: "In inspection" },
                { Batch: "BT-086", Order: "GR-2404", Product: "Palm-leaf serving tray", Cluster: "Thanjavur Makers", Artisans: 9, "Approved units": 64, "Production date": "03 Dec 2026", Status: "Dispatched" },
            ];
        case "dispatch":
            return orders.filter((order) => order.status === "Ready to ship" || order.progress > 80).map((order, index) => ({ Order: order.id, Buyer: order.buyer, Carrier: index % 2 ? "Blue Dart" : "Delhivery", Packages: Math.ceil(order.quantity / 24), "Dispatch date": order.due, "Tracking ref": `GRY${240801 + index}`, Status: order.status === "Ready to ship" ? "Ready to dispatch" : "Packing" }));
        case "impact":
            return [{ Passport: "IP-GR-2407", Order: "GR-2407", Buyer: "Infosys", Product: "Welcome kit collection", Cluster: "Madurai & Thanjavur", Artisans: 24, "Verified earnings": formatINR(148600), Status: "Ready to share" }, { Passport: "IP-GR-2404", Order: "GR-2404", Buyer: "The Good Cart", Product: "Diwali artisan gift box", Cluster: "3 artisan collectives", Artisans: 24, "Verified earnings": formatINR(216400), Status: "Published" }];
        case "sustainability":
            return [
                { Metric: "Artisan participation", Value: `${artisans.length} people`, Type: "Verified", Period: "Dec 2026" },
                { Metric: "Artisan earnings", Value: formatINR(totalArtisanEarnings), Type: "Verified ledger", Period: "Dec 2026" },
                { Metric: "Recycled packaging", Value: "72%", Type: "Supplier-reported", Period: "Q4 2026" },
                { Metric: "Material wastage", Value: "6.4%", Type: "Estimated", Period: "Q4 2026" },
                { Metric: "Quality rejection", Value: "2.1%", Type: "Verified inspections", Period: "Dec 2026" },
            ];
        case "users":
            return [
                { User: "Dharsan Menon", Email: "dharsan@gramya.demo", Role: "Super Admin", "Last active": "Today, 9:42 AM", Status: "Active" },
                { User: "Kalaivani R.", Email: "kalaivani@gramya.demo", Role: "Cluster Manager", "Last active": "Today, 9:18 AM", Status: "Active" },
                { User: "Saraswathi N.", Email: "saraswathi@gramya.demo", Role: "Quality Inspector", "Last active": "Today, 8:56 AM", Status: "Active" },
                { User: "Arun Kumar", Email: "arun@gramya.demo", Role: "Procurement Manager", "Last active": "Yesterday", Status: "Active" },
            ];
        case "roles":
            return [
                { Role: "Super Admin", Users: 2, Orders: "Full access", Production: "Full access", Payments: "Approve", Settings: "Manage" },
                { Role: "Cluster Manager", Users: 4, Orders: "View / update", Production: "Manage", Payments: "View", Settings: "Cluster only" },
                { Role: "Quality Inspector", Users: 3, Orders: "View", Production: "Inspect", Payments: "No access", Settings: "No access" },
                { Role: "Procurement Manager", Users: 2, Orders: "View", Production: "View", Payments: "No access", Settings: "No access" },
                { Role: "Artisan", Users: String(artisans.length), Orders: "Assigned only", Production: "Own tasks", Payments: "Own earnings", Settings: "Own profile" },
            ];
        case "audit":
            return activity.map((item, index) => ({ Time: `${9 - index}:42 AM`, User: item.person, Action: item.action, Record: ["GR-2408", "BT-089", "PR-041", "GR-2408"][index], Source: "Web workspace", Status: "Logged" }));
        case "settings":
            return [
                { Setting: "Default workspace", Value: "South India", Description: "Workspace scope for the operations team", Status: "Enabled" },
                { Setting: "Order risk alerts", Value: "Email + in-app", Description: "Notify managers when an order is at risk", Status: "Enabled" },
                { Setting: "Payment approval threshold", Value: "₹25,000", Description: "Second approval required above this amount", Status: "Enabled" },
                { Setting: "Demo data persistence", Value: "Browser storage", Description: "Local changes remain in this browser", Status: "Enabled" },
            ];
        default:
            return orders.map((order) => ({ Order: order.id, Buyer: order.buyer, Product: order.title, Quantity: order.quantity, Value: formatINR(order.value), Deadline: order.due, Status: order.status }));
    }
}
function metricsFor(moduleId, rows, orders) {
    switch (moduleId) {
        case "artisans": return [["Active artisans", String(artisans.length), "Across 3 artisan collectives"], ["Units this month", "8,420", "Across all production tasks"], ["Estimated earnings", formatINR(totalArtisanEarnings, true), "Synthetic profile estimates"]];
        case "inventory": return [["Material types", String(materials.length), "Across 8 categories"], ["Low stock", String(materials.filter((material) => material.available < material.reorder).length), "Needs procurement review"], ["Stock valuation", formatINR(materials.reduce((sum, material) => sum + material.available * material.price, 0), true), "Current demo inventory"]];
        case "procurement": return [["Suggested requests", String(rows.length).padStart(2, "0"), "BOM-driven recommendations"], ["Pending approval", "01", "Human review required"], ["Avg. lead time", "3 days", "Local supplier estimate"]];
        case "quality": return [["Pending inspection", String(rows.filter((row) => row.Status === "Pending").length), "Across current inspection queue"], ["Approved today", "216", "Human-inspected units"], ["Defect rate", "2.1%", "Verified demo inspections"]];
        case "payments": return [["Pending approval", String(rows.filter((row) => row.Status === "Pending approval").length), "Artisan payouts"], ["Ready to pay", formatINR(148600, true), "Approved task earnings"], ["Paid this month", formatINR(280000, true), "Demo transaction history"]];
        case "earnings": return [["Total earnings", formatINR(totalArtisanEarnings, true), "This month · demo ledger"], ["Awaiting review", formatINR(48600, true), "Human approval required"], ["Artisan participants", String(artisans.length), "Across 3 collectives"]];
        case "production-planning": return [["Active work orders", String(orders.filter((order) => order.status === "In production").length), "Across three artisan clusters"], ["Units in progress", "8,420", "Planned vs actual tracking"], ["Approved plan", savedPlan() ? savedPlan()?.orderId ?? "1" : "—", savedPlan() ? "Human-approved local demo plan" : "No new plan approved"]];
        case "capacity": return [["Total artisans", String(artisans.length), "Across 3 clusters"], ["Avg. utilisation", "69%", "Weighted demo capacity"], ["Available hours", "1,240", "Estimated weekly capacity"]];
        case "sustainability": return [["Artisan earnings", formatINR(totalArtisanEarnings, true), "Verified demo ledger"], ["Recycled packaging", "72%", "Supplier-reported"], ["Rejection rate", "2.1%", "Verified inspections"]];
        case "orders": return [["Active orders", String(orders.filter((order) => order.status !== "Ready to ship").length), "Across corporate buyers"], ["Order value", formatINR(orders.reduce((sum, order) => sum + order.value, 0), true), "Current pipeline"], ["At-risk orders", String(orders.filter((order) => order.risk === "High").length), "Requires operational review"]];
        default: return [["Records", String(rows.length), "Current demo dataset"], ["Active orders", String(orders.length), "Across corporate buyers"], ["Last updated", "2 min ago", "Local demonstration data"]];
    }
}
const statusNames = new Set(["Active", "Prospect", "Busy", "Available", "In progress", "Ready to assign", "Quality check", "Approved", "Rework", "Pending", "Low stock", "In stock", "Pending approval", "Draft", "Paid", "Quality approved", "In inspection", "Dispatched", "Ready to share", "Published", "Verified", "Enabled", "Logged", "Present", "Absent", "Ready to dispatch", "Packing"]);
const DISPLAY_TO_BACKEND_ROLE = {
    "Super Admin": "SUPER_ADMIN",
    "Cluster Manager": "CLUSTER_MANAGER",
    "Procurement Manager": "PROCUREMENT_MANAGER",
    "Quality Inspector": "QUALITY_INSPECTOR",
    "Artisan": "ARTISAN",
    "Corporate Buyer": "CORPORATE_BUYER",
};

const CREATE_ROLES = {
    products: ["SUPER_ADMIN", "PROCUREMENT_MANAGER"],
    bom: ["SUPER_ADMIN", "PROCUREMENT_MANAGER"],
    artisans: ["SUPER_ADMIN", "CLUSTER_MANAGER"],
    clusters: ["SUPER_ADMIN"],
    inventory: ["SUPER_ADMIN", "CLUSTER_MANAGER", "PROCUREMENT_MANAGER"],
    procurement: ["SUPER_ADMIN", "CLUSTER_MANAGER", "PROCUREMENT_MANAGER"],
    tasks: ["SUPER_ADMIN", "CLUSTER_MANAGER"],
    tracking: ["SUPER_ADMIN", "CLUSTER_MANAGER"],
    quality: ["SUPER_ADMIN", "QUALITY_INSPECTOR"],
    attendance: ["SUPER_ADMIN", "CLUSTER_MANAGER", "ARTISAN"],
    dispatch: ["SUPER_ADMIN", "CLUSTER_MANAGER"],
    batches: ["SUPER_ADMIN", "CLUSTER_MANAGER"],
    users: ["SUPER_ADMIN"],
};

function getCurrentBackendRole() {
    try {
        const raw = localStorage.getItem("gramya.role") || "";
        return DISPLAY_TO_BACKEND_ROLE[raw] || raw.toUpperCase();
    } catch {
        return "";
    }
}

export default function ModulePage() {
    const { moduleId = "" } = useParams();
    const navigate = useNavigate();
    const module = moduleLabels[moduleId];
    const toast = useToast();
    const [query, setQuery] = useState("");
    const [sortKey, setSortKey] = useState("");
    const [ascending, setAscending] = useState(true);
    const [page, setPage] = useState(1);
    const [inspectionRecorded, setInspectionRecorded] = useState(() => savedAction("gramya.inspection.recorded"));
    const [attendanceMarked, setAttendanceMarked] = useState(() => savedAction("gramya.attendance.recorded"));
    const [paymentApproved, setPaymentApproved] = useState(() => savedAction("gramya.payments.approved"));

    const isApiModule = ["products", "bom", "customers", "suppliers", "production-planning", "capacity", "payments", "artisans", "clusters", "inventory", "procurement", "tasks", "tracking", "quality", "attendance", "earnings", "batches", "dispatch"].includes(moduleId);
    const [apiItems, setApiItems] = useState([]);
    const [clusters, setClusters] = useState([]);
    const [refOrders, setRefOrders] = useState([]);
    const [refProducts, setRefProducts] = useState([]);
    const [refArtisans, setRefArtisans] = useState([]);
    const [refBatches, setRefBatches] = useState([]);
    const [apiLoading, setApiLoading] = useState(false);
    const [batchModalOpen, setBatchModalOpen] = useState(false);
    const [batchForm, setBatchForm] = useState({ order: "", quantity: "" });
    const [savingBatch, setSavingBatch] = useState(false);
    const [apiError, setApiError] = useState("");
    const [modalOpen, setModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [publicPassportOpen, setPublicPassportOpen] = useState(false);
    const [selectedPassport, setSelectedPassport] = useState(null);
    const [selectedUser, setSelectedUser] = useState(null);
    const [selectedRole, setSelectedRole] = useState(null);
    const [selectedAudit, setSelectedAudit] = useState(null);
    const [selectedSetting, setSelectedSetting] = useState(null);
    const [selectedCustomer, setSelectedCustomer] = useState(null);
    const [selectedSupplier, setSelectedSupplier] = useState(null);
    const [selectedDetail, setSelectedDetail] = useState(null);
    const [submitting, setSubmitting] = useState(false);

    const loadApiModule = useCallback(async () => {
        if (!isApiModule) return;
        setApiLoading(true);
        setApiError("");
        try {
            if (moduleId === "products") {
                const data = await v1Api.listProducts({ page: 1, limit: 100 });
                setApiItems(Array.isArray(data?.items) ? data.items : []);
            } else if (moduleId === "bom") {
                const [bomData, prodData] = await Promise.all([
                    v1Api.listBom({ page: 1, limit: 100 }),
                    v1Api.listProducts({ page: 1, limit: 100 }).catch(() => ({ items: [] })),
                ]);
                setApiItems(Array.isArray(bomData?.items) ? bomData.items : []);
                setRefProducts(Array.isArray(prodData?.items) ? prodData.items : []);
            } else if (moduleId === "customers" || moduleId === "production-planning") {
                const data = await v1Api.listOrders({ page: 1, limit: 100 });
                setApiItems(Array.isArray(data?.items) ? data.items : []);
            } else if (moduleId === "suppliers") {
                const data = await v1Api.listInventory({ page: 1, limit: 100 });
                setApiItems(Array.isArray(data?.items) ? data.items : []);
            } else if (moduleId === "capacity") {
                const [clusterData, artisanData] = await Promise.all([
                    v1Api.listClusters({ page: 1, limit: 100 }),
                    v1Api.listArtisans({ page: 1, limit: 100 }).catch(() => ({ items: [] })),
                ]);
                setApiItems(Array.isArray(clusterData?.items) ? clusterData.items : []);
                setRefArtisans(Array.isArray(artisanData?.items) ? artisanData.items : []);
            } else if (moduleId === "artisans") {
                const [artisanData, clusterData] = await Promise.all([
                    v1Api.listArtisans({ page: 1, limit: 100 }),
                    v1Api.listClusters({ page: 1, limit: 100 }).catch(() => ({ items: [] })),
                ]);
                setApiItems(Array.isArray(artisanData?.items) ? artisanData.items : []);
                setClusters(Array.isArray(clusterData?.items) ? clusterData.items : []);
            } else if (moduleId === "clusters") {
                const data = await v1Api.listClusters({ page: 1, limit: 100 });
                setApiItems(Array.isArray(data?.items) ? data.items : []);
            } else if (moduleId === "inventory") {
                const [invData, clusterData] = await Promise.all([
                    v1Api.listInventory({ page: 1, limit: 100 }),
                    v1Api.listClusters({ page: 1, limit: 100 }).catch(() => ({ items: [] })),
                ]);
                setApiItems(Array.isArray(invData?.items) ? invData.items : []);
                setClusters(Array.isArray(clusterData?.items) ? clusterData.items : []);
            } else if (moduleId === "procurement") {
                const [procData, clusterData] = await Promise.all([
                    v1Api.listProcurement({ page: 1, limit: 100 }),
                    v1Api.listClusters({ page: 1, limit: 100 }).catch(() => ({ items: [] })),
                ]);
                setApiItems(Array.isArray(procData?.items) ? procData.items : []);
                setClusters(Array.isArray(clusterData?.items) ? clusterData.items : []);
            } else if (moduleId === "tasks" || moduleId === "tracking") {
                const [prodData, orderData, productData, artisanData] = await Promise.all([
                    v1Api.listProduction({ page: 1, limit: 100 }),
                    v1Api.listOrders({ page: 1, limit: 100 }).catch(() => ({ items: [] })),
                    v1Api.listProducts({ page: 1, limit: 100 }).catch(() => ({ items: [] })),
                    v1Api.listArtisans({ page: 1, limit: 100 }).catch(() => ({ items: [] })),
                ]);
                setApiItems(Array.isArray(prodData?.items) ? prodData.items : []);
                setRefOrders(Array.isArray(orderData?.items) ? orderData.items : []);
                setRefProducts(Array.isArray(productData?.items) ? productData.items : []);
                setRefArtisans(Array.isArray(artisanData?.items) ? artisanData.items : []);
            } else if (moduleId === "quality") {
                const [qualData, batchData] = await Promise.all([
                    v1Api.listQuality({ page: 1, limit: 100 }),
                    v1Api.listBatches({ page: 1, limit: 100 }).catch(() => ({ items: [] })),
                ]);
                setApiItems(Array.isArray(qualData?.items) ? qualData.items : []);
                setRefBatches(Array.isArray(batchData?.items) ? batchData.items : []);
            } else if (moduleId === "attendance") {
                const [attData, artisanData] = await Promise.all([
                    v1Api.listAttendance({ page: 1, limit: 100 }),
                    v1Api.listArtisans({ page: 1, limit: 100 }).catch(() => ({ items: [] })),
                ]);
                setApiItems(Array.isArray(attData?.items) ? attData.items : []);
                setRefArtisans(Array.isArray(artisanData?.items) ? artisanData.items : []);
            } else if (moduleId === "earnings" || moduleId === "payments") {
                const data = await v1Api.listEarnings({ page: 1, limit: 100 });
                setApiItems(Array.isArray(data?.items) ? data.items : []);
            } else if (moduleId === "batches") {
                const data = await v1Api.listBatches({ page: 1, limit: 100 });
                setApiItems(Array.isArray(data?.items) ? data.items : []);
            } else if (moduleId === "dispatch") {
                const [dispData, orderData, batchData] = await Promise.all([
                    v1Api.listDispatch({ page: 1, limit: 100 }),
                    v1Api.listOrders({ page: 1, limit: 100 }).catch(() => ({ items: [] })),
                    v1Api.listBatches({ page: 1, limit: 100 }).catch(() => ({ items: [] })),
                ]);
                setApiItems(Array.isArray(dispData?.items) ? dispData.items : []);
                setRefOrders(Array.isArray(orderData?.items) ? orderData.items : []);
                setRefBatches(Array.isArray(batchData?.items) ? batchData.items : []);
            }
        } catch (err) {
            setApiError(err instanceof Error ? err.message : `Failed to load ${moduleId}.`);
        } finally {
            setApiLoading(false);
        }
    }, [isApiModule, moduleId]);

    useEffect(() => {
        setPage(1);
        setQuery("");
        setSortKey("");
        if (isApiModule) {
            loadApiModule();
        }
    }, [isApiModule, loadApiModule]);

    const currentOrders = readStoredOrders();
    const rows = useMemo(() => {
        if (moduleId === "customers") {
            const byBuyer = new Map();
            for (const o of apiItems) {
                const key = String(o.buyer?._id || o.buyer || o.buyerName || o.clientName || "Unknown");
                const name = o.buyerName || o.clientName || "Corporate Buyer";
                const entry = byBuyer.get(key) || { name, active: 0, value: 0, lastOrder: o.orderNumber || o._id };
                if (!["FULFILLED", "CANCELLED"].includes(o.status)) entry.active += 1;
                entry.value += o.orderValue ?? 0;
                byBuyer.set(key, entry);
            }
            return [...byBuyer.values()].map((c) => ({
                Buyer: c.name,
                "Active orders": c.active,
                "Committed value": formatINR(c.value),
                "Last order": c.lastOrder,
                Status: c.active > 0 ? "Active" : "Completed",
            }));
        }
        if (moduleId === "capacity") {
            return apiItems.map((c) => {
                const clusterArtisans = refArtisans.filter((a) => String(a.cluster?._id || a.cluster) === String(c._id));
                const weeklyCap = clusterArtisans.reduce((s, a) => s + (a.weeklyCapacity || 0), 0);
                return {
                    Cluster: c.name || "—",
                    Location: c.region || "—",
                    Artisans: clusterArtisans.length,
                    "Weekly capacity": `${formatNumber(weeklyCap)} units`,
                    Status: c.isActive === false ? "Inactive" : "Active",
                };
            });
        }
        if (moduleId === "production-planning") {
            return apiItems
                .filter((o) => ["PLANNING", "IN_PRODUCTION"].includes(o.status))
                .map((o) => {
                    const lineItems = Array.isArray(o.lineItems) ? o.lineItems : [];
                    const qty = lineItems.reduce((s, l) => s + (l.quantity || 0), 0) || o.quantity || 0;
                    return {
                        Order: o.orderNumber || o._id,
                        Product: lineItems.map((l) => l.product?.name).filter(Boolean).join(", ") || o.notes || "Corporate order",
                        Cluster: o.cluster?.name || "Unassigned",
                        "Planned units": qty,
                        "Target date": o.dueDate ? new Date(o.dueDate).toLocaleDateString("en-IN") : "—",
                        Status: o.status,
                    };
                });
        }
        if (moduleId === "suppliers") {
            const bySupplier = new Map();
            for (const item of apiItems) {
                const name = (item.supplier || "").trim() || "Unassigned supplier";
                const entry = bySupplier.get(name) || { name, count: 0 };
                entry.count += 1;
                bySupplier.set(name, entry);
            }
            return [...bySupplier.values()].map((s) => ({
                Supplier: s.name,
                "Materials supplied": s.count,
                Status: "Active",
            }));
        }
        if (moduleId === "bom") {
            return apiItems.map((b) => {
                const items = Array.isArray(b.items) ? b.items : [];
                const matCost = items.reduce((s, i) => s + (i.quantityPerUnit || 0) * (i.unitCost || 0), 0);
                return {
                    _raw: b,
                    Product: refProducts.find((p) => p._id === (b.product?._id || b.product))?.name || b.product || "—",
                    Version: `v${b.version ?? 1}`,
                    Materials: items.map((i) => `${i.materialName} (${i.quantityPerUnit} ${i.unit})`).join(", ") || "—",
                    "Material cost": formatINR(matCost),
                };
            });
        }
        if (moduleId === "products") {
            return apiItems.map((p) => ({
                _raw: p,
                SKU: p.sku || "—",
                Product: p.name || "—",
                Category: p.category || "—",
                "Selling price": formatINR(p.unitPrice ?? p.unitSellingPrice ?? 0),
                "Labor cost": formatINR(p.estimatedLaborCost ?? p.labourCostPerUnit ?? 0),
                Status: p.isActive === false ? "Inactive" : "Active",
            }));
        }
        if (moduleId === "artisans") {
            return apiItems.map((a) => ({
                _raw: a,
                ID: a.artisanId || a._id?.slice(-6) || "—",
                Artisan: a.name || "—",
                Cluster: a.cluster?.name || a.clusterId || "—",
                Skills: Array.isArray(a.skills) && a.skills.length ? a.skills.join(", ") : "—",
                "Weekly capacity": `${a.weeklyCapacity ?? 0} units`,
                Status: a.status || (a.isActive === false ? "INACTIVE" : "ACTIVE"),
            }));
        }
        if (moduleId === "clusters") {
            return apiItems.map((c) => ({
                _raw: c,
                Cluster: c.name || "—",
                Region: c.region || "—",
                Address: c.address || "—",
                Status: c.isActive === false ? "Inactive" : "Active",
            }));
        }
        if (moduleId === "inventory") {
            return apiItems.map((i) => ({
                _raw: i,
                SKU: i.sku || "—",
                Material: i.materialName || "—",
                Available: `${i.onHand ?? i.availableQuantity ?? 0} ${i.unit || ""}`.trim(),
                Reserved: `${i.reserved ?? i.reservedQuantity ?? 0} ${i.unit || ""}`.trim(),
                "Reorder at": `${i.reorderLevel ?? 0} ${i.unit || ""}`.trim(),
                Supplier: i.supplier || "—",
                Status: (i.onHand ?? 0) <= (i.reorderLevel ?? 0) ? "Low stock" : "In stock",
            }));
        }
        if (moduleId === "procurement") {
            return apiItems.map((p) => ({
                _raw: p,
                Request: p.requestNumber || p._id?.slice(-6) || "—",
                Material: p.materialName || p.items?.[0]?.materialName || "—",
                Quantity: `${p.quantity ?? p.items?.[0]?.quantity ?? 0} ${p.unit || ""}`.trim(),
                Supplier: p.supplier || "—",
                "Est. cost": formatINR(p.estimatedCost ?? p.totalCost ?? 0),
                Status: p.status || "PENDING",
            }));
        }
        if (moduleId === "tasks" || moduleId === "tracking") {
            return apiItems.map((t) => ({
                _raw: t,
                Task: t.taskNumber || t._id?.slice(-6) || "—",
                Order: t.order?.orderNumber || t.orderNumber || "—",
                Product: t.product?.name || t.productName || "—",
                "Target units": t.targetQuantity ?? t.quantity ?? 0,
                "Completed": t.completedQuantity ?? 0,
                Status: t.status || "PENDING",
            }));
        }
        if (moduleId === "quality") {
            return apiItems.map((q) => ({
                _raw: q,
                Inspection: q._id?.slice(-6) || "—",
                Batch: q.batch?.batchNumber || "—",
                Inspector: q.inspector?.name || "—",
                Checks: Array.isArray(q.checks) ? `${q.checks.filter((c) => c.passed).length}/${q.checks.length} passed` : "—",
                Status: q.result || "PENDING",
            }));
        }
        if (moduleId === "attendance") {
            return apiItems.map((a) => ({
                _raw: a,
                Artisan: a.artisan?.name || "—",
                Date: a.date ? new Date(a.date).toLocaleDateString("en-IN") : "—",
                "Completed units": a.completedUnits ?? 0,
                Status: a.status || "PRESENT",
            }));
        }
        if (moduleId === "earnings" || moduleId === "payments") {
            return apiItems.map((e) => ({
                _raw: e,
                Artisan: e.artisan?.name || "—",
                "Approved units": e.units ?? e.unitsCompleted ?? e.quantity ?? 0,
                Amount: formatINR(e.amount ?? 0),
                Status: e.status || "PENDING",
            }));
        }
        if (moduleId === "batches") {
            return apiItems.map((b) => ({
                _raw: b,
                Batch: b.batchNumber || b._id?.slice(-6) || "—",
                Order: b.order?.orderNumber || "—",
                Product: b.product?.name || "—",
                Quantity: b.quantity ?? 0,
                Status: b.status || "CREATED",
            }));
        }
        if (moduleId === "batches") {
            const eligible = refOrders.filter((o) => ["PLANNING", "IN_PRODUCTION", "QUALITY_CHECK"].includes(o.status));
            setBatchForm({ order: eligible[0]?._id || "", quantity: "" });
            if (refOrders.length === 0) {
                v1Api.listOrders({ page: 1, limit: 100 })
                    .then((d) => {
                        const items = Array.isArray(d?.items) ? d.items : [];
                        setRefOrders(items);
                        const firstEligible = items.find((o) => ["PLANNING", "IN_PRODUCTION", "QUALITY_CHECK"].includes(o.status));
                        if (firstEligible) setBatchForm((prev) => ({ ...prev, order: prev.order || firstEligible._id }));
                    })
                    .catch(() => { });
            }
            setBatchModalOpen(true);
            return;
        }
        if (moduleId === "dispatch") {
            return apiItems.map((d) => ({
                _raw: d,
                Order: d.order?.orderNumber || "—",
                Batch: Array.isArray(d.batches) && d.batches.length > 0
                    ? d.batches.map((b) => b?.batchNumber || b).join(", ")
                    : d.batch?.batchNumber || "—",
                Carrier: d.carrier || "—",
                "Tracking ref": d.trackingNumber || d.trackingReference || "—",
                Status: d.status || "DISPATCHED",
            }));
        }
        return createRows(moduleId, currentOrders);
    }, [moduleId, apiItems, refProducts, currentOrders]);

    const metrics = useMemo(() => {
        if (moduleId === "products") {
            const activeCount = apiItems.filter((p) => p.isActive !== false).length;
            return [
                ["Total products", String(apiItems.length), "Active catalog"],
                ["Active catalogue", String(activeCount), "Available for orders"],
                ["Categories", String(new Set(apiItems.map((p) => p.category).filter(Boolean)).size), "Distinct craft lines"],
            ];
        }
        if (moduleId === "artisans") {
            const activeCount = apiItems.filter((a) => (a.status || "ACTIVE") === "ACTIVE").length;
            const totalCap = apiItems.reduce((sum, a) => sum + (a.weeklyCapacity || 0), 0);
            return [
                ["Total artisans", String(apiItems.length), "Active directory"],
                ["Active artisans", String(activeCount), "Available for allocation"],
                ["Weekly capacity", formatNumber(totalCap), "Combined units / week"],
            ];
        }
        if (moduleId === "clusters") {
            const activeCount = apiItems.filter((c) => c.isActive !== false).length;
            return [
                ["Total clusters", String(apiItems.length), "Active collectives"],
                ["Active clusters", String(activeCount), "Operational collectives"],
                ["Regions", String(new Set(apiItems.map((c) => c.region).filter(Boolean)).size), "Geographic coverage"],
            ];
        }
        if (moduleId === "inventory") {
            const lowStock = apiItems.filter((i) => (i.onHand ?? 0) <= (i.reorderLevel ?? 0)).length;
            const valuation = apiItems.reduce((sum, i) => sum + (i.onHand ?? 0) * (i.unitCost ?? 0), 0);
            return [
                ["Material records", String(apiItems.length), "Live stock"],
                ["Low stock", String(lowStock), "At or below reorder level"],
                ["Stock valuation", formatINR(valuation, true), "On-hand value"],
            ];
        }
        if (moduleId === "earnings" || moduleId === "payments") {
            const totalAmt = apiItems.reduce((s, e) => s + (e.amount ?? 0), 0);
            const pendingAmt = apiItems.filter((e) => e.status === "PENDING_APPROVAL").reduce((s, e) => s + (e.amount ?? 0), 0);
            const approvedAmt = apiItems.filter((e) => e.status === "APPROVED").reduce((s, e) => s + (e.amount ?? 0), 0);
            const paidAmt = apiItems.filter((e) => e.status === "PAID").reduce((s, e) => s + (e.amount ?? 0), 0);
            if (moduleId === "payments") {
                return [
                    ["Pending approval", String(apiItems.filter((e) => e.status === "PENDING_APPROVAL").length), "Artisan payouts"],
                    ["Ready to pay", formatINR(approvedAmt, true), "Approved task earnings"],
                    ["Paid", formatINR(paidAmt, true), "Completed payouts"],
                ];
            }
            return [
                ["Total earnings", formatINR(totalAmt, true), `${apiItems.length} records`],
                ["Awaiting review", formatINR(pendingAmt, true), "Approval required"],
                ["Paid", formatINR(paidAmt, true), "Completed payouts"],
            ];
        }
        if (isApiModule) {
            return [
                ["Records", String(rows.length), "Live records"],
                ["Filtered", String(rows.length), "Live API dataset"],
                ["Status", apiLoading ? "Loading" : "Connected", "Backend /api/v1"],
            ];
        }
        return metricsFor(moduleId, rows, currentOrders);
    }, [moduleId, isApiModule, apiLoading, apiItems, rows, currentOrders]);

    const filteredRows = useMemo(() => {
        const needle = query.trim().toLowerCase();
        const matching = rows.filter((row) => Object.entries(row).some(([k, value]) => k !== "_raw" && String(value).toLowerCase().includes(needle)));
        if (!sortKey)
            return matching;
        return [...matching].sort((a, b) => String(a[sortKey]).localeCompare(String(b[sortKey]), undefined, { numeric: true }) * (ascending ? 1 : -1));
    }, [rows, query, sortKey, ascending]);
    const pageSize = 8;
    const pages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
    const visibleRows = filteredRows.slice((page - 1) * pageSize, page * pageSize);
    const keys = rows[0] ? Object.keys(rows[0]).filter((k) => k !== "_raw") : [];
    if (!module)
        return <div className="page"><PageHeader title="Page not found" description="This module is not available in the current workspace." actions={<Link className="button button-primary" to="/dashboard">Back to dashboard <ArrowRight size={15} /></Link>} /></div>;
    const exportRows = () => {
        try {
            exportToExcel({
                rows: filteredRows,
                moduleName: module.title,
                sheetName: module.title,
            });
            toast(`Exported ${filteredRows.length} ${module.title.toLowerCase()} records to Excel (.xlsx).`);
        } catch (err) {
            toast(err instanceof Error ? err.message : "Failed to export Excel file.", "error");
        }
    };
    const mainAction = () => {
        if (moduleId === "batches") {
            const eligible = refOrders.filter((o) => ["PLANNING", "IN_PRODUCTION", "QUALITY_CHECK"].includes(o.status));
            setBatchForm({ order: eligible[0]?._id || "", quantity: "" });
            if (refOrders.length === 0) {
                v1Api.listOrders({ page: 1, limit: 100 })
                    .then((d) => {
                        const items = Array.isArray(d?.items) ? d.items : [];
                        setRefOrders(items);
                        const firstEligible = items.find((o) => ["PLANNING", "IN_PRODUCTION", "QUALITY_CHECK"].includes(o.status));
                        if (firstEligible) setBatchForm((prev) => ({ ...prev, order: prev.order || firstEligible._id }));
                    })
                    .catch(() => { });
            }
            setBatchModalOpen(true);
            return;
        }
        if (isApiModule || moduleId === "users") {
            setEditingItem(null);
            if (moduleId === "users" && clusters.length === 0) {
                v1Api.listClusters({ page: 1, limit: 100 }).then((d) => setClusters(Array.isArray(d?.items) ? d.items : [])).catch(() => { });
            }
            setModalOpen(true);
            return;
        }
        if (["inventory", "capacity", "earnings", "sustainability", "audit", "roles"].includes(moduleId)) {
            exportRows();
            return;
        }
        if (moduleId === "capacity") {
            return apiItems.map((c) => {
                const clusterArtisans = refArtisans.filter((a) => String(a.cluster?._id || a.cluster) === String(c._id));
                const weeklyCap = clusterArtisans.reduce((s, a) => s + (a.weeklyCapacity || 0), 0);
                return {
                    Cluster: c.name || "—",
                    Location: c.region || "—",
                    Artisans: clusterArtisans.length,
                    "Weekly capacity": `${formatNumber(weeklyCap)} units`,
                    Status: c.isActive === false ? "Inactive" : "Active",
                };
            });
        }
        if (moduleId === "production-planning") {
            navigate("/tasks");
            return;
        }
        if (moduleId === "payments") {
            if (!window.confirm("Approve the pending demo payout batch? This updates only local demonstration data."))
                return;
            if (recordAction("gramya.payments.approved")) {
                setPaymentApproved(true);
                toast("Demo payout batch approved. No payment has been sent.");
            }
            else
                toast("Payout approval could not be saved in this browser.", "error");
            return;
        }
        if (moduleId === "quality") {
            if (!window.confirm("Record the inspected sample as approved? This is a human-confirmed demo record."))
                return;
            if (recordAction("gramya.inspection.recorded")) {
                setInspectionRecorded(true);
                toast("Inspection result recorded in this demo session.");
            }
            else
                toast("Inspection result could not be saved in this browser.", "error");
            return;
        }
        if (moduleId === "attendance") {
            if (recordAction("gramya.attendance.recorded")) {
                setAttendanceMarked(true);
                toast("Attendance recorded for the selected demo artisan.");
            }
            else
                toast("Attendance could not be saved in this browser.", "error");
            return;
        }
        if (moduleId === "procurement") {
            const requestId = `PR-${String(Date.now()).slice(-3)}`;
            const draft = {
                id: requestId,
                status: "Pending approval",
                createdAt: new Date().toISOString(),
                materials: rows
                    .filter((row) => String(row.Request).startsWith("SUG-"))
                    .map((row) => `${String(row.Material)}: ${String(row["Suggested qty"])}`),
            };
            try {
                localStorage.setItem("gramya.purchaseRequest", JSON.stringify(draft));
                toast(`${requestId} created as a draft. Authorised approval is still required.`);
            }
            catch (error) {
                console.error("Could not save purchase request.", error);
                toast("Purchase request could not be saved in this browser.", "error");
            }
            return;
        }
        if (moduleId === "batches") {
            const eligible = refOrders.filter((o) => ["PLANNING", "IN_PRODUCTION", "QUALITY_CHECK"].includes(o.status));
            setBatchForm({ order: eligible[0]?._id || "", quantity: "" });
            if (refOrders.length === 0) {
                v1Api.listOrders({ page: 1, limit: 100 })
                    .then((d) => {
                        const items = Array.isArray(d?.items) ? d.items : [];
                        setRefOrders(items);
                        const firstEligible = items.find((o) => ["PLANNING", "IN_PRODUCTION", "QUALITY_CHECK"].includes(o.status));
                        if (firstEligible) setBatchForm((prev) => ({ ...prev, order: prev.order || firstEligible._id }));
                    })
                    .catch(() => { });
            }
            setBatchModalOpen(true);
            return;
        }
        if (moduleId === "dispatch") {
            toast("Dispatch checklist opened. Confirm the quality release before carrier hand-off.", "success");
            return;
        }
        if (moduleId === "impact") {
            setSelectedPassport(rows[0] || null);
            setPublicPassportOpen(true);
            toast("Impact passport preview is ready for the flagship order.");
            return;
        }
        toast(`${module.action} is recorded as a demo workflow. Review the current records below.`);
    };
    const currentRole = getCurrentBackendRole();
    const canCreate = !isApiModule && moduleId !== "users"
        ? true
        : (CREATE_ROLES[moduleId] || []).includes(currentRole);

    return (<div className="page module-page">
        <PageHeader eyebrow={`${module.category} · Operations workspace`} title={module.title} description={module.description} actions={<><button className="button button-secondary" onClick={exportRows}><Download size={15} /> Export</button>{canCreate && <button className="button button-primary" onClick={mainAction}>{moduleId === "payments" ? <Check size={16} /> : ["inventory", "capacity", "earnings", "sustainability", "audit", "roles"].includes(moduleId) ? <Download size={15} /> : <Plus size={16} />}{module.action}</button>}</>} />
        {moduleId === "production-planning" && <PlanningBanner />}
        {moduleId === "impact" && <PassportPreview />}
        {moduleId === "settings" && <SettingsControls onSave={(preferences) => {
            try {
                localStorage.setItem("gramya.settings", JSON.stringify(preferences));
                toast("Workspace settings saved in this browser.");
            }
            catch (error) {
                console.error("Could not save workspace settings.", error);
                toast("Workspace settings could not be saved in this browser.", "error");
            }
        }} />}
        {moduleId === "quality" && <div className="human-inspection-note"><ClipboardCheck size={16} /><span><strong>Human-led quality</strong> · Image checks can support an inspector, but never approve products automatically.</span><button onClick={mainAction}>Record inspection</button></div>}
        {moduleId === "procurement" && <div className="module-info-banner"><Boxes size={16} /><span>Suggested quantities are derived from the demonstration bill of materials. Purchase requests require authorised approval before supplier orders are created.</span></div>}
        <div className="module-metrics">{metrics.map(([label, value, note], index) => <article className="module-metric-card" key={label}><span className={`module-metric-icon module-metric-icon-${index}`}><ModuleMetricIcon index={index} /></span><span className="module-metric-content"><small>{label}</small><strong>{value}</strong><em>{note}</em></span></article>)}</div>
        <Panel title={moduleId === "inventory" ? "Material stock" : moduleId === "artisans" ? "Artisan directory" : moduleId === "procurement" ? "Suggested purchase requests" : `${module.title} records`} subtitle={isApiModule ? `${filteredRows.length} records` : `${filteredRows.length} records · demo data`} className="module-records-panel">
            <div className="module-table-toolbar"><label className="table-search"><Search size={15} /><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder={`Search ${module.title.toLowerCase()}...`} /></label><span>{isApiModule ? <button className="icon-button" aria-label="Refresh" onClick={loadApiModule} disabled={apiLoading}><RefreshCw size={14} /></button> : <><Users size={14} /> Updated 2 minutes ago</>}</span></div>
            <div className="table-scroll"><table className="data-table module-table"><thead><tr>{keys.map((key) => <th key={key}>{key.toUpperCase()} <button className="sort-button" aria-label={`Sort by ${key}`} onClick={() => { setSortKey(key); setAscending(sortKey === key ? !ascending : true); }}><ArrowUpDown size={12} /></button></th>)}<th /></tr></thead><tbody>
                {isApiModule && apiLoading && <tr><td colSpan={Math.max(1, keys.length + 1)}><div className="empty-state"><RefreshCw size={20} /><strong>Loading {module.title.toLowerCase()}...</strong><span>Fetching records from the backend.</span></div></td></tr>}
                {isApiModule && !apiLoading && apiError && <tr><td colSpan={Math.max(1, keys.length + 1)}><div className="empty-state"><Search size={20} /><strong>Could not load {module.title.toLowerCase()}</strong><span>{apiError}</span><button className="button button-secondary button-small" onClick={loadApiModule}><RefreshCw size={14} /> Retry</button></div></td></tr>}
                {(!isApiModule || (!apiLoading && !apiError)) && visibleRows.map((row, rowIndex) => <tr key={`${String(row[keys[0]])}-${rowIndex}`}>{keys.map((key, index) => { const value = String(row[key]); const statusLike = key.toLowerCase().includes("status") || statusNames.has(value); return <td key={key}>{statusLike ? <StatusBadge status={value} /> : index === 0 ? <strong className="module-primary-cell">{value}</strong> : value}</td>; })}<td><button className="icon-button row-view" aria-label={`Open ${String(row[keys[0]])}`} onClick={() => { if (isApiModule && row._raw) { setEditingItem(row._raw); setModalOpen(true); } else if (moduleId === "impact") { setSelectedPassport(row); setPublicPassportOpen(true); } else if (moduleId === "users") { setSelectedUser(row); } else if (moduleId === "roles") { setSelectedRole(row); } else if (moduleId === "audit") { setSelectedAudit(row); } else if (moduleId === "settings") { setSelectedSetting(row); } else if (moduleId === "customers") { setSelectedCustomer(row); } else if (moduleId === "suppliers") { setSelectedSupplier(row); } else if (["sustainability", "capacity", "production-planning"].includes(moduleId)) { setSelectedDetail({ title: module.title, eyebrow: `${module.category.toUpperCase()} · DETAILS`, row }); } else { toast(`${String(row[keys[0]])} selected for review.`); } }}><ArrowRight size={15} /></button></td></tr>)}
                {(!isApiModule || (!apiLoading && !apiError)) && visibleRows.length === 0 && <tr><td colSpan={Math.max(1, keys.length + 1)}><div className="empty-state"><Search size={20} /><strong>No records found</strong><span>Try a different search term.</span></div></td></tr>}
            </tbody></table></div>
            <div className="table-pagination"><span>Showing <strong>{filteredRows.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, filteredRows.length)}</strong> of <strong>{filteredRows.length}</strong> records</span><div className="pagination-controls"><button className="button button-small button-secondary" disabled={page === 1} onClick={() => setPage(page - 1)}><ArrowLeftIcon /> Previous</button><span className="module-page-number">{page} / {pages}</span><button className="button button-small button-secondary" disabled={page === pages} onClick={() => setPage(page + 1)}>Next <ArrowRight size={14} /></button></div></div>
        </Panel>
        {(inspectionRecorded || attendanceMarked || paymentApproved) && <div className="module-action-success"><Check size={15} /> {inspectionRecorded ? "Human inspection result saved locally." : attendanceMarked ? "Attendance record saved locally." : "Payout approval saved locally. No funds were transferred."}</div>}
        <div className="module-related-links"><span>RELATED WORKFLOWS</span><Link to="/orders">Corporate orders <ArrowRight size={13} /></Link><Link to="/feasibility">Order feasibility <ArrowRight size={13} /></Link><Link to="/copilot">GRAMYA Intelligence <ArrowRight size={13} /></Link></div>
        {(isApiModule || moduleId === "users") && modalOpen && (
            <ResourceModal
                moduleId={moduleId}
                editingItem={editingItem}
                clusters={clusters}
                refOrders={refOrders}
                refProducts={refProducts}
                refArtisans={refArtisans}
                refBatches={refBatches}
                submitting={submitting}
                onClose={() => { if (!submitting) { setModalOpen(false); setEditingItem(null); } }}
                onSave={async (payload) => {
                    if (submitting) return;
                    setSubmitting(true);
                    try {
                        if (moduleId === "products") {
                            if (editingItem?._id) {
                                await v1Api.updateProduct(editingItem._id, payload);
                                toast("Product updated successfully.");
                            } else {
                                await v1Api.createProduct(payload);
                                toast("Product created successfully.");
                            }
                        } else if (moduleId === "customers" || moduleId === "production-planning") {
                            const data = await v1Api.listOrders({ page: 1, limit: 100 });
                            setApiItems(Array.isArray(data?.items) ? data.items : []);
                        } else if (moduleId === "suppliers") {
                            const data = await v1Api.listInventory({ page: 1, limit: 100 });
                            setApiItems(Array.isArray(data?.items) ? data.items : []);
                        } else if (moduleId === "capacity") {
                            const [clusterData, artisanData] = await Promise.all([
                                v1Api.listClusters({ page: 1, limit: 100 }),
                                v1Api.listArtisans({ page: 1, limit: 100 }).catch(() => ({ items: [] })),
                            ]);
                            setApiItems(Array.isArray(clusterData?.items) ? clusterData.items : []);
                            setRefArtisans(Array.isArray(artisanData?.items) ? artisanData.items : []);
                        } else if (moduleId === "artisans") {
                            if (editingItem?._id) {
                                await v1Api.updateArtisan(editingItem._id, payload);
                                toast("Artisan updated successfully.");
                            } else {
                                await v1Api.createArtisan(payload);
                                toast("Artisan created successfully.");
                            }
                        } else if (moduleId === "clusters") {
                            if (editingItem?._id) {
                                await v1Api.updateCluster(editingItem._id, payload);
                                toast("Cluster updated successfully.");
                            } else {
                                await v1Api.createCluster(payload);
                                toast("Cluster created successfully.");
                            }
                        } else if (moduleId === "inventory") {
                            if (editingItem?._id) {
                                await v1Api.updateInventory(editingItem._id, payload);
                                toast("Inventory updated successfully.");
                            } else {
                                await v1Api.createInventory(payload);
                                toast("Inventory record created successfully.");
                            }
                        } else if (moduleId === "procurement") {
                            if (payload?._action === "approve") {
                                await v1Api.approveProcurement(editingItem._id);
                                toast("Procurement request approved.");
                            } else if (payload?._action === "reject") {
                                await v1Api.rejectProcurement(editingItem._id);
                                toast("Procurement request rejected.");
                            } else if (payload?._action === "confirm") {
                                await v1Api.confirmProcurement(editingItem._id);
                                toast("Procurement purchase confirmed.");
                            } else if (payload?._action === "receive") {
                                const items = (editingItem.items || []).map((i) => ({
                                    materialName: i.materialName,
                                    quantity: i.quantity,
                                }));
                                await v1Api.receiveProcurement(editingItem._id, { items });
                                toast("Procurement materials marked received.");
                            } else if (editingItem?._id) {
                                await v1Api.updateProcurement(editingItem._id, payload);
                                toast("Procurement request updated successfully.");
                            } else {
                                await v1Api.createProcurement(payload);
                                toast("Procurement request created successfully.");
                            }
                        } else if (moduleId === "tasks" || moduleId === "tracking") {
                            if (payload?._action === "approve") {
                                await v1Api.approveProduction(editingItem._id);
                                toast("Production task approved.");
                            } else if (payload?._action === "reject") {
                                await v1Api.rejectProduction(editingItem._id);
                                toast("Production task rejected.");
                            } else if (payload?._action === "progress") {
                                const remaining = Math.max(1, (editingItem.quantity ?? 1) - (editingItem.completedQuantity ?? 0));
                                await v1Api.recordProductionProgress(editingItem._id, {
                                    units: remaining,
                                });
                                toast("Production progress recorded.");
                            } else {
                                await v1Api.createProduction(payload);
                                toast("Production task created successfully.");
                            }
                        } else if (moduleId === "earnings") {
                            if (payload?._action === "approve") {
                                await v1Api.approveEarning(editingItem._id);
                                toast("Earning approved.");
                            } else if (payload?._action === "reject") {
                                await v1Api.rejectEarning(editingItem._id);
                                toast("Earning rejected.");
                            } else if (payload?._action === "mark-paid") {
                                await v1Api.markEarningPaid(editingItem._id);
                                toast("Earning marked as paid.");
                            }
                        } else if (moduleId === "quality") {
                            await v1Api.createQuality(payload);
                            toast("Quality inspection recorded successfully.");
                        } else if (moduleId === "attendance") {
                            if (editingItem?._id) {
                                await v1Api.updateAttendance(editingItem._id, payload);
                                toast("Attendance updated successfully.");
                            } else {
                                await v1Api.createAttendance(payload);
                                toast("Attendance recorded successfully.");
                            }
                        } else if (moduleId === "dispatch") {
                            if (payload?._action === "transition-status" && payload?.status) {
                                await v1Api.updateDispatchStatus(editingItem._id, { status: payload.status });
                                toast(`Dispatch marked as ${payload.status.toLowerCase()}.`);
                            } else {
                                await v1Api.createDispatch(payload);
                                toast("Dispatch created successfully.");
                            }
                        } else if (moduleId === "users") {
                            await v1Api.createManagedUser(payload);
                            toast("User account created successfully.");
                        } else if (moduleId === "bom") {
                            if (editingItem?._id) {
                                await v1Api.updateBom(editingItem._id, payload);
                                toast("BOM updated successfully.");
                            } else {
                                await v1Api.createBom(payload);
                                toast("BOM created successfully.");
                            }
                        }
                        setModalOpen(false);
                        setEditingItem(null);
                        await loadApiModule();
                    } catch (err) {
                        toast(err instanceof Error ? err.message : "Operation failed.", "error");
                    } finally {
                        setSubmitting(false);
                    }
                }}
            />
        )}
        {publicPassportOpen && moduleId === "impact" && (() => {
            const activePassport = selectedPassport || rows[0] || {};
            return (
                <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setPublicPassportOpen(false); }}>
                    <section className="modal-card" role="dialog" aria-modal="true">
                        <div className="modal-heading">
                            <div>
                                <span className="eyebrow">PUBLIC IMPACT PASSPORT · VERIFIED</span>
                                <h2>{activePassport.Passport || "—"} — {activePassport.Buyer || "Corporate Buyer"}</h2>
                            </div>
                            <button className="icon-button" aria-label="Close dialog" onClick={() => setPublicPassportOpen(false)}><X size={18} /></button>
                        </div>
                        <div className="form-grid">
                            <label className="form-field"><span>Order</span><input value={activePassport.Order || "—"} readOnly disabled /></label>
                            <label className="form-field"><span>Status</span><input value={activePassport.Status || "Ready to share"} readOnly disabled /></label>
                            <label className="form-field form-full"><span>Product</span><input value={activePassport.Product || "—"} readOnly disabled /></label>
                            <label className="form-field"><span>Cluster</span><input value={activePassport.Cluster || "—"} readOnly disabled /></label>
                            <label className="form-field"><span>Artisans</span><input value={activePassport.Artisans ?? "—"} readOnly disabled /></label>
                            <label className="form-field form-full"><span>Verified earnings</span><input value={activePassport["Verified earnings"] || "—"} readOnly disabled /></label>
                        </div>
                        <div className="modal-actions">
                            <button type="button" className="button button-primary" onClick={() => setPublicPassportOpen(false)}>Close</button>
                        </div>
                    </section>
                </div>
            );
        })()}
        {selectedUser && moduleId === "users" && (
            <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelectedUser(null); }}>
                <section className="modal-card" role="dialog" aria-modal="true">
                    <div className="modal-heading">
                        <div>
                            <span className="eyebrow">ADMINISTRATION · USER DETAILS</span>
                            <h2>{selectedUser.User || selectedUser.Name || "User Details"}</h2>
                        </div>
                        <button className="icon-button" aria-label="Close dialog" onClick={() => setSelectedUser(null)}><X size={18} /></button>
                    </div>
                    <div className="form-grid">
                        <label className="form-field"><span>Full name</span><input value={selectedUser.User || selectedUser.Name || "—"} readOnly disabled /></label>
                        <label className="form-field"><span>Email</span><input value={selectedUser.Email || "—"} readOnly disabled /></label>
                        <label className="form-field"><span>Role</span><input value={selectedUser.Role || "—"} readOnly disabled /></label>
                        <label className="form-field"><span>Last active</span><input value={selectedUser["Last active"] || "—"} readOnly disabled /></label>
                        <label className="form-field form-full"><span>Status</span><input value={selectedUser.Status || "—"} readOnly disabled /></label>
                    </div>
                    <div className="modal-actions">
                        <button type="button" className="button button-primary" onClick={() => setSelectedUser(null)}>Close</button>
                    </div>
                </section>
            </div>
        )}
        {selectedRole && moduleId === "roles" && (
            <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelectedRole(null); }}>
                <section className="modal-card" role="dialog" aria-modal="true">
                    <div className="modal-heading">
                        <div>
                            <span className="eyebrow">ADMINISTRATION · ROLES & PERMISSIONS</span>
                            <h2>Role &amp; Permissions Details</h2>
                        </div>
                        <button className="icon-button" aria-label="Close dialog" onClick={() => setSelectedRole(null)}><X size={18} /></button>
                    </div>
                    <div className="form-grid">
                        <label className="form-field"><span>Role</span><input value={selectedRole.Role || "—"} readOnly disabled /></label>
                        <label className="form-field"><span>Assigned users</span><input value={selectedRole.Users ?? "—"} readOnly disabled /></label>
                        <label className="form-field"><span>Orders</span><input value={selectedRole.Orders || "—"} readOnly disabled /></label>
                        <label className="form-field"><span>Production</span><input value={selectedRole.Production || "—"} readOnly disabled /></label>
                        <label className="form-field"><span>Payments</span><input value={selectedRole.Payments || "—"} readOnly disabled /></label>
                        <label className="form-field"><span>Settings</span><input value={selectedRole.Settings || "—"} readOnly disabled /></label>
                    </div>
                    <div className="modal-actions">
                        <button type="button" className="button button-primary" onClick={() => setSelectedRole(null)}>Close</button>
                    </div>
                </section>
            </div>
        )}
        {selectedAudit && moduleId === "audit" && (
            <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelectedAudit(null); }}>
                <section className="modal-card" role="dialog" aria-modal="true">
                    <div className="modal-heading">
                        <div>
                            <span className="eyebrow">ADMINISTRATION · AUDIT LOG</span>
                            <h2>Audit Log Details</h2>
                        </div>
                        <button className="icon-button" aria-label="Close dialog" onClick={() => setSelectedAudit(null)}><X size={18} /></button>
                    </div>
                    <div className="form-grid">
                        <label className="form-field"><span>Time</span><input value={selectedAudit.Time || "—"} readOnly disabled /></label>
                        <label className="form-field"><span>User</span><input value={selectedAudit.User || "—"} readOnly disabled /></label>
                        <label className="form-field form-full"><span>Action</span><input value={selectedAudit.Action || "—"} readOnly disabled /></label>
                        <label className="form-field"><span>Record</span><input value={selectedAudit.Record || "—"} readOnly disabled /></label>
                        <label className="form-field"><span>Source</span><input value={selectedAudit.Source || "—"} readOnly disabled /></label>
                        <label className="form-field form-full"><span>Status</span><input value={selectedAudit.Status || "—"} readOnly disabled /></label>
                    </div>
                    <div className="modal-actions">
                        <button type="button" className="button button-primary" onClick={() => setSelectedAudit(null)}>Close</button>
                    </div>
                </section>
            </div>
        )}
        {selectedSetting && moduleId === "settings" && (
            <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelectedSetting(null); }}>
                <section className="modal-card" role="dialog" aria-modal="true">
                    <div className="modal-heading">
                        <div>
                            <span className="eyebrow">ADMINISTRATION · SETTINGS</span>
                            <h2>Settings Details</h2>
                        </div>
                        <button className="icon-button" aria-label="Close dialog" onClick={() => setSelectedSetting(null)}><X size={18} /></button>
                    </div>
                    <div className="form-grid">
                        <label className="form-field"><span>Setting</span><input value={selectedSetting.Setting || "—"} readOnly disabled /></label>
                        <label className="form-field"><span>Value</span><input value={selectedSetting.Value || "—"} readOnly disabled /></label>
                        <label className="form-field form-full"><span>Description</span><input value={selectedSetting.Description || "—"} readOnly disabled /></label>
                        <label className="form-field form-full"><span>Status</span><input value={selectedSetting.Status || "—"} readOnly disabled /></label>
                    </div>
                    <div className="modal-actions">
                        <button type="button" className="button button-primary" onClick={() => setSelectedSetting(null)}>Close</button>
                    </div>
                </section>
            </div>
        )}
        {selectedCustomer && moduleId === "customers" && (
            <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelectedCustomer(null); }}>
                <section className="modal-card" role="dialog" aria-modal="true">
                    <div className="modal-heading">
                        <div>
                            <span className="eyebrow">BUSINESS · CUSTOMER & BUYER DETAILS</span>
                            <h2>{selectedCustomer.Buyer || "Customer Details"}</h2>
                        </div>
                        <button className="icon-button" aria-label="Close dialog" onClick={() => setSelectedCustomer(null)}><X size={18} /></button>
                    </div>
                    <div className="form-grid">
                        <label className="form-field form-full"><span>Buyer / Customer</span><input value={selectedCustomer.Buyer || "—"} readOnly disabled /></label>
                        <label className="form-field"><span>Active orders</span><input value={selectedCustomer["Active orders"] ?? 0} readOnly disabled /></label>
                        <label className="form-field"><span>Committed value</span><input value={selectedCustomer["Committed value"] || "—"} readOnly disabled /></label>
                        <label className="form-field"><span>Last order</span><input value={selectedCustomer["Last order"] || "—"} readOnly disabled /></label>
                        <label className="form-field"><span>Status</span><input value={selectedCustomer.Status || "Active"} readOnly disabled /></label>
                    </div>
                    <div className="modal-actions">
                        <button type="button" className="button button-primary" onClick={() => setSelectedCustomer(null)}>Close</button>
                    </div>
                </section>
            </div>
        )}
        {selectedSupplier && moduleId === "suppliers" && (
            <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelectedSupplier(null); }}>
                <section className="modal-card" role="dialog" aria-modal="true">
                    <div className="modal-heading">
                        <div>
                            <span className="eyebrow">SUPPLY CHAIN · SUPPLIER DETAILS</span>
                            <h2>{selectedSupplier.Supplier || "Supplier Details"}</h2>
                        </div>
                        <button className="icon-button" aria-label="Close dialog" onClick={() => setSelectedSupplier(null)}><X size={18} /></button>
                    </div>
                    <div className="form-grid">
                        <label className="form-field form-full"><span>Supplier</span><input value={selectedSupplier.Supplier || "—"} readOnly disabled /></label>
                        <label className="form-field"><span>Materials supplied</span><input value={selectedSupplier["Materials supplied"] ?? 0} readOnly disabled /></label>
                        <label className="form-field"><span>Status</span><input value={selectedSupplier.Status || "Active"} readOnly disabled /></label>
                        <label className="form-field form-full">
                            <span>Inventory materials</span>
                            <input
                                value={apiItems
                                    .filter((item) => ((item.supplier || "").trim() || "Unassigned supplier") === selectedSupplier.Supplier)
                                    .map((item) => item.materialName)
                                    .filter(Boolean)
                                    .join(", ") || "—"}
                                readOnly
                                disabled
                            />
                        </label>
                    </div>
                    <div className="modal-actions">
                        <button type="button" className="button button-primary" onClick={() => setSelectedSupplier(null)}>Close</button>
                    </div>
                </section>
            </div>
        )}
        {selectedDetail && (
            <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelectedDetail(null); }}>
                <section className="modal-card" role="dialog" aria-modal="true">
                    <div className="modal-heading">
                        <div>
                            <span className="eyebrow">{selectedDetail.eyebrow}</span>
                            <h2>{selectedDetail.title} Details</h2>
                        </div>
                        <button className="icon-button" aria-label="Close dialog" onClick={() => setSelectedDetail(null)}><X size={18} /></button>
                    </div>
                    <div className="form-grid">
                        {Object.entries(selectedDetail.row)
                            .filter(([k]) => k !== "_raw")
                            .map(([k, v]) => (
                                <label className="form-field" key={k}>
                                    <span>{k}</span>
                                    <input value={v === null || v === undefined || v === "" ? "—" : String(v)} readOnly disabled />
                                </label>
                            ))}
                    </div>
                    <div className="modal-actions">
                        <button type="button" className="button button-primary" onClick={() => setSelectedDetail(null)}>Close</button>
                    </div>
                </section>
            </div>
        )}
        {batchModalOpen && (
            <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="create-batch-title">
                <div className="modal-card" style={{ maxWidth: 480 }}>
                    <div className="modal-header">
                        <div>
                            <span className="modal-eyebrow">TRACEABILITY · PRODUCTION BATCH</span>
                            <h2 id="create-batch-title">Create production batch</h2>
                        </div>
                        <button className="icon-button" aria-label="Close" onClick={() => setBatchModalOpen(false)}>
                            <X size={18} />
                        </button>
                    </div>
                    <form
                        className="form-grid"
                        onSubmit={async (e) => {
                            e.preventDefault();
                            if (!batchForm.order) {
                                toast("Please select an eligible order.", "error");
                                return;
                            }
                            setSavingBatch(true);
                            try {
                                await v1Api.createBatch({
                                    order: batchForm.order,
                                    quantity: batchForm.quantity ? Number(batchForm.quantity) : undefined,
                                });
                                toast("Production batch created and queued for quality inspection.");
                                setBatchModalOpen(false);
                                await loadApiModule();
                            } catch (err) {
                                toast(err instanceof Error ? err.message : "Failed to create production batch.", "error");
                            } finally {
                                setSavingBatch(false);
                            }
                        }}
                    >
                        <label className="form-field form-full">
                            <span>Corporate order *</span>
                            <select
                                required
                                value={batchForm.order}
                                onChange={(e) => setBatchForm((prev) => ({ ...prev, order: e.target.value }))}
                            >
                                <option value="">Select an order in planning/production</option>
                                {refOrders
                                    .filter((o) => ["PLANNING", "IN_PRODUCTION", "QUALITY_CHECK"].includes(o.status))
                                    .map((o) => (
                                        <option key={o._id} value={o._id}>
                                            {o.orderNumber} — {o.buyerName || o.clientName || "Order"} ({o.status})
                                        </option>
                                    ))}
                            </select>
                        </label>
                        <label className="form-field form-full">
                            <span>Batch quantity (optional — defaults to task quantity)</span>
                            <input
                                type="number"
                                min={1}
                                value={batchForm.quantity}
                                onChange={(e) => setBatchForm((prev) => ({ ...prev, quantity: e.target.value }))}
                                placeholder="e.g. 10"
                            />
                        </label>
                        <div className="modal-actions form-full" style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                            <button type="button" className="button button-secondary" onClick={() => setBatchModalOpen(false)}>
                                Cancel
                            </button>
                            <button type="submit" className="button button-primary" disabled={savingBatch}>
                                {savingBatch ? "Creating..." : "Create batch"}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        )}
    </div>);
}
function ModuleMetricIcon({ index }) {
    const icons = [Boxes, Users, ClipboardCheck];
    const Icon = icons[index % icons.length];
    return <Icon size={16} />;
}
function ArrowLeftIcon() {
    return <ArrowDown size={14} className="arrow-left-rotate" />;
}
function PlanningBanner() {
    const approved = savedPlan();
    return <div className={`planning-banner ${approved ? "planning-banner-approved" : ""}`}><span className="planning-banner-icon">{approved ? <Check size={16} /> : <ClipboardCheck size={16} />}</span><span><strong>{approved ? `Approved plan · ${approved.orderId}` : "No new feasibility plan approved"}</strong><small>{approved ? `Strategy: ${approved.plan} · ${new Date(approved.approvedAt).toLocaleString("en-IN")}` : "Run a feasibility analysis and approve a plan to add its allocation here."}</small></span><Link className="button button-secondary button-small" to="/feasibility">{approved ? "View analysis" : "Open feasibility"} <ArrowRight size={13} /></Link></div>;
}
function PassportPreview() {
    return <div className="passport-preview"><span className="passport-seal"><Check size={18} /></span><div><span className="eyebrow">PUBLIC IMPACT PASSPORT · DEMO PREVIEW</span><strong>Where craft meets purpose</strong><p>Order GR-2407 · Infosys welcome kit collection · 24 verified artisan participants.</p></div><div className="passport-proof"><span><small>ARTISAN EARNINGS</small><strong>₹1,48,600</strong></span><span><small>TRACEABLE BATCHES</small><strong>4 batches</strong></span></div><button className="button button-primary button-small" onClick={() => window.print()}>Preview passport <ArrowRight size={13} /></button></div>;
}
function SettingsControls({ onSave }) {
    const [savedPreferences] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem("gramya.settings") ?? '{"notifications":true,"digest":false}');
        }
        catch (error) {
            console.error("Could not load workspace settings.", error);
            return { notifications: true, digest: false };
        }
    });
    const [notifications, setNotifications] = useState(savedPreferences.notifications);
    const [digest, setDigest] = useState(savedPreferences.digest);
    return <div className="settings-controls"><div><span><strong>Order risk alerts</strong><small>In-app updates when a commitment needs attention.</small></span><input type="checkbox" checked={notifications} onChange={(event) => setNotifications(event.target.checked)} /></div><div><span><strong>Weekly impact digest</strong><small>Summarise artisan participation and earnings.</small></span><input type="checkbox" checked={digest} onChange={(event) => setDigest(event.target.checked)} /></div>  <button className="button button-primary button-small" onClick={() => onSave({ notifications, digest })}><Check size={14} /> Save preferences</button></div>;
}

function ResourceModal({ moduleId, editingItem, clusters, refOrders = [], refProducts = [], refArtisans = [], refBatches = [], submitting, onClose, onSave }) {
    const isProduct = moduleId === "products";
    const isCluster = moduleId === "clusters";
    const isInventory = moduleId === "inventory";
    const isProcurement = moduleId === "procurement";
    const isProduction = moduleId === "tasks" || moduleId === "tracking";
    const isQuality = moduleId === "quality";
    const isAttendance = moduleId === "attendance";
    const isDispatch = moduleId === "dispatch";
    const isUsers = moduleId === "users";
    const isBom = moduleId === "bom";
    const isBatches = moduleId === "batches";
    const isEarningsOrPayments = moduleId === "earnings" || moduleId === "payments";
    const [sku, setSku] = useState(editingItem?.sku || "");
    const [name, setName] = useState(editingItem?.name || "");
    const [category, setCategory] = useState(editingItem?.category || "Handicraft");
    const [unitPrice, setUnitPrice] = useState(editingItem?.unitPrice ?? 500);
    const [estimatedLaborCost, setEstimatedLaborCost] = useState(editingItem?.estimatedLaborCost ?? 100);
    const [isActive, setIsActive] = useState(editingItem?.isActive !== false);

    const [cluster, setCluster] = useState(editingItem?.cluster?._id || editingItem?.cluster || clusters[0]?._id || "");
    const [phone, setPhone] = useState(editingItem?.phone || "");
    const [skills, setSkills] = useState(Array.isArray(editingItem?.skills) ? editingItem.skills.join(", ") : "");
    const [weeklyCapacity, setWeeklyCapacity] = useState(editingItem?.weeklyCapacity ?? 25);
    const [status, setStatus] = useState(editingItem?.status || "ACTIVE");

    const [region, setRegion] = useState(editingItem?.region || "Tamil Nadu");
    const [address, setAddress] = useState(editingItem?.address || "");

    const [materialName, setMaterialName] = useState(editingItem?.materialName || editingItem?.items?.[0]?.materialName || "");
    const [unit, setUnit] = useState(editingItem?.unit || editingItem?.items?.[0]?.unit || "kg");
    const [onHand, setOnHand] = useState(editingItem?.onHand ?? 0);
    const [reserved, setReserved] = useState(editingItem?.reserved ?? 0);
    const [reorderLevel, setReorderLevel] = useState(editingItem?.reorderLevel ?? 10);
    const [unitCost, setUnitCost] = useState(editingItem?.unitCost ?? editingItem?.items?.[0]?.estimatedUnitCost ?? 0);
    const [supplier, setSupplier] = useState(editingItem?.supplier || "");

    const [requestNumber, setRequestNumber] = useState(editingItem?.requestNumber || `PR-${String(Date.now()).slice(-4)}`);
    const [procQty, setProcQty] = useState(editingItem?.items?.[0]?.quantity ?? 50);
    const [procNotes, setProcNotes] = useState(editingItem?.notes || "");

    const [orderId, setOrderId] = useState(editingItem?.order?._id || editingItem?.order || refOrders[0]?._id || "");
    const [productId, setProductId] = useState(editingItem?.product?._id || editingItem?.product || refProducts[0]?._id || "");
    const [artisanId, setArtisanId] = useState(editingItem?.artisan?._id || editingItem?.artisan || refArtisans[0]?._id || "");
    const [taskQty, setTaskQty] = useState(editingItem?.quantity ?? 20);
    const [pieceRate, setPieceRate] = useState(editingItem?.pieceRate ?? 80);
    const [dueDate, setDueDate] = useState(editingItem?.dueDate ? String(editingItem.dueDate).slice(0, 10) : "2026-12-30");

    const [batchId, setBatchId] = useState(editingItem?.batch?._id || editingItem?.batch || editingItem?.batches?.[0]?._id || editingItem?.batches?.[0] || refBatches[0]?._id || "");
    const [checkName, setCheckName] = useState("Visual & finish check");
    const [checkPassed, setCheckPassed] = useState(true);

    const [attDate, setAttDate] = useState(editingItem?.date ? String(editingItem.date).slice(0, 10) : new Date().toISOString().slice(0, 10));
    const [attStatus, setAttStatus] = useState(editingItem?.status || "PRESENT");
    const [completedUnits, setCompletedUnits] = useState(editingItem?.completedUnits ?? 0);

    const [carrier, setCarrier] = useState("Blue Dart");
    const [trackingNumber, setTrackingNumber] = useState(`GRY-${String(Date.now()).slice(-6)}`);
    const [dispatchNumber, setDispatchNumber] = useState(`DSP-${String(Date.now()).slice(-4)}`);

    const [userEmail, setUserEmail] = useState("");
    const [userPassword, setUserPassword] = useState("");
    const [userRole, setUserRole] = useState("CLUSTER_MANAGER");

    const handleSubmit = (event) => {
        event.preventDefault();
        if (isProduct) {
            onSave({
                sku: sku.trim().toUpperCase(),
                name: name.trim(),
                category: category.trim(),
                unitPrice: Number(unitPrice),
                estimatedLaborCost: Number(estimatedLaborCost),
                isActive,
            });
        } else if (isCluster) {
            onSave({
                name: name.trim(),
                region: region.trim(),
                address: address.trim(),
                isActive,
            });
        } else if (isInventory) {
            onSave({
                cluster,
                sku: sku.trim().toUpperCase(),
                materialName: materialName.trim(),
                unit: unit.trim(),
                onHand: Number(onHand),
                reserved: Number(reserved),
                reorderLevel: Number(reorderLevel),
                unitCost: Number(unitCost),
                supplier: supplier.trim(),
            });
        } else if (isProcurement) {
            onSave({
                requestNumber: requestNumber.trim().toUpperCase(),
                cluster,
                items: [{
                    materialName: materialName.trim(),
                    unit: unit.trim(),
                    quantity: Number(procQty),
                    estimatedUnitCost: Number(unitCost),
                }],
                ...(procNotes.trim() ? { notes: procNotes.trim() } : {}),
            });
        } else if (isProduction) {
            onSave({
                order: orderId,
                product: productId,
                artisan: artisanId,
                quantity: Number(taskQty),
                pieceRate: Number(pieceRate),
                dueDate,
            });
        } else if (isQuality) {
            onSave({
                batch: batchId,
                checks: [{ name: checkName.trim(), passed: checkPassed }],
                ...(procNotes.trim() ? { notes: procNotes.trim() } : {}),
            });
        } else if (isAttendance) {
            onSave({
                artisan: artisanId,
                date: attDate,
                status: attStatus,
                completedUnits: Number.parseInt(completedUnits, 10) || 0,
                ...(procNotes.trim() ? { notes: procNotes.trim() } : {}),
            });
        } else if (isDispatch) {
            onSave({
                dispatchNumber: dispatchNumber.trim().toUpperCase(),
                order: orderId,
                batches: (() => {
                    const orderApproved = refBatches
                        .filter((b) => String(b.order?._id || b.order) === String(orderId) && b.status === "APPROVED")
                        .map((b) => b._id);
                    return orderApproved.length > 0 ? orderApproved : [batchId];
                })(),
                carrier: carrier.trim(),
                trackingNumber: trackingNumber.trim(),
            });
        } else if (isUsers) {
            onSave({
                name: name.trim(),
                email: userEmail.trim(),
                password: userPassword,
                role: userRole,
                ...(userRole === "CLUSTER_MANAGER" && cluster ? { cluster } : {}),
            });
        } else if (isBom) {
            onSave({
                product: productId,
                version: Number(editingItem?.version ?? 1),
                items: [{
                    materialName: materialName.trim(),
                    quantityPerUnit: Number(procQty),
                    unit: unit.trim(),
                    unitCost: Number(unitCost),
                }],
            });
        } else {
            onSave({
                name: name.trim(),
                cluster,
                phone: phone.trim(),
                skills: skills.split(",").map((s) => s.trim()).filter(Boolean),
                weeklyCapacity: Number(weeklyCapacity),
                status,
            });
        }
    };

    const label = isProduct ? "product" : isBom ? "BOM" : isCluster ? "cluster" : isInventory ? "material" : isProcurement ? "purchase request" : isProduction ? "production task" : isQuality ? "quality inspection" : isAttendance ? "attendance" : isDispatch ? "dispatch" : isUsers ? "user" : isBatches ? "production batch" : isEarningsOrPayments ? (moduleId === "payments" ? "payment" : "earning") : "artisan";

    return (
        <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <section className="modal-card" role="dialog" aria-modal="true">
                <div className="modal-heading">
                    <div>
                        <span className="eyebrow">{isProduct || isInventory ? "SUPPLY CHAIN" : isEarningsOrPayments ? "FINANCE" : "OPERATIONS"} · {label.toUpperCase()}</span>
                        <h2>{isEarningsOrPayments || isBatches ? `${label.charAt(0).toUpperCase() + label.slice(1)} details` : editingItem ? `Edit ${label}` : `Add ${label}`}</h2>
                    </div>
                    <button className="icon-button" aria-label="Close dialog" onClick={onClose} disabled={submitting}><X size={18} /></button>
                </div>
                <form className="form-grid" onSubmit={handleSubmit}>
                    {isProduct ? (
                        <>
                            <label className="form-field"><span>SKU</span><input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="e.g. GRA-BAMBOO-01" required disabled={submitting} /></label>
                            <label className="form-field"><span>Category</span><input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="e.g. Coconut craft" required disabled={submitting} /></label>
                            <label className="form-field form-full"><span>Product name</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Handwoven Bamboo Tray" required disabled={submitting} /></label>
                            <label className="form-field"><span>Selling price (₹)</span><input type="number" min="0" value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} required disabled={submitting} /></label>
                            <label className="form-field"><span>Est. labor cost (₹)</span><input type="number" min="0" value={estimatedLaborCost} onChange={(e) => setEstimatedLaborCost(e.target.value)} required disabled={submitting} /></label>
                            <label className="form-field form-full"><span>Status</span><select value={isActive ? "true" : "false"} onChange={(e) => setIsActive(e.target.value === "true")} disabled={submitting}><option value="true">Active</option><option value="false">Inactive</option></select></label>
                        </>
                    ) : isCluster ? (
                        <>
                            <label className="form-field form-full"><span>Cluster name</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Madurai Collective" required disabled={submitting} /></label>
                            <label className="form-field form-full"><span>Region</span><input value={region} onChange={(e) => setRegion(e.target.value)} placeholder="e.g. Madurai, Tamil Nadu" required disabled={submitting} /></label>
                            <label className="form-field form-full"><span>Address</span><input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="e.g. 12 Craft Street, Madurai" disabled={submitting} /></label>
                            <label className="form-field form-full"><span>Status</span><select value={isActive ? "true" : "false"} onChange={(e) => setIsActive(e.target.value === "true")} disabled={submitting}><option value="true">Active</option><option value="false">Inactive</option></select></label>
                        </>
                    ) : isInventory ? (
                        <>
                            <label className="form-field form-full"><span>Cluster</span><select value={cluster} onChange={(e) => setCluster(e.target.value)} required disabled={submitting}><option value="">Select a cluster</option>{clusters.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</select></label>
                            <label className="form-field"><span>Material name</span><input value={materialName} onChange={(e) => setMaterialName(e.target.value)} placeholder="e.g. Coconut shell blanks" required disabled={submitting} /></label>
                            <label className="form-field"><span>Unit</span><input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="e.g. kg, pieces" required disabled={submitting} /></label>
                            <label className="form-field"><span>On hand</span><input type="number" min="0" value={onHand} onChange={(e) => setOnHand(e.target.value)} required disabled={submitting} /></label>
                            <label className="form-field"><span>Reserved</span><input type="number" min="0" value={reserved} onChange={(e) => setReserved(e.target.value)} required disabled={submitting} /></label>
                            <label className="form-field"><span>Reorder level</span><input type="number" min="0" value={reorderLevel} onChange={(e) => setReorderLevel(e.target.value)} required disabled={submitting} /></label>
                            <label className="form-field"><span>Unit cost (₹)</span><input type="number" min="0" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} required disabled={submitting} /></label>
                            <label className="form-field"><span>SKU (optional)</span><input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="e.g. MAT-01" disabled={submitting} /></label>
                            <label className="form-field"><span>Supplier</span><input value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="e.g. Madurai Coir" disabled={submitting} /></label>
                        </>
                    ) : isProcurement ? (
                        <>
                            <label className="form-field"><span>Request number</span><input value={requestNumber} onChange={(e) => setRequestNumber(e.target.value)} placeholder="e.g. PR-2401" required disabled={submitting} /></label>
                            <label className="form-field"><span>Cluster</span><select value={cluster} onChange={(e) => setCluster(e.target.value)} required disabled={submitting}><option value="">Select a cluster</option>{clusters.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</select></label>
                            <label className="form-field"><span>Material name</span><input value={materialName} onChange={(e) => setMaterialName(e.target.value)} placeholder="e.g. Coconut shell blanks" required disabled={submitting} /></label>
                            <label className="form-field"><span>Unit</span><input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="e.g. pieces, kg" required disabled={submitting} /></label>
                            <label className="form-field"><span>Quantity</span><input type="number" min="1" value={procQty} onChange={(e) => setProcQty(e.target.value)} required disabled={submitting} /></label>
                            <label className="form-field"><span>Est. unit cost (₹)</span><input type="number" min="0" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} required disabled={submitting} /></label>
                            <label className="form-field form-full"><span>Notes (optional)</span><input value={procNotes} onChange={(e) => setProcNotes(e.target.value)} placeholder="Optional notes" disabled={submitting} /></label>
                        </>
                    ) : isProduction ? (
                        (() => {
                            const selectedOrderObj = refOrders.find((o) => o._id === orderId);
                            const orderClusterId = selectedOrderObj?.cluster?._id || selectedOrderObj?.cluster || "";
                            const eligibleArtisans = orderClusterId
                                ? refArtisans.filter((a) => String(a.cluster?._id || a.cluster) === String(orderClusterId))
                                : refArtisans;
                            return (
                                <>
                                    <label className="form-field form-full"><span>Corporate order</span><select value={orderId} onChange={(e) => {
                                        const nextOrderId = e.target.value;
                                        setOrderId(nextOrderId);
                                        const nextOrder = refOrders.find((o) => o._id === nextOrderId);
                                        const nextClusterId = nextOrder?.cluster?._id || nextOrder?.cluster || "";
                                        const nextArtisans = nextClusterId
                                            ? refArtisans.filter((a) => String(a.cluster?._id || a.cluster) === String(nextClusterId))
                                            : refArtisans;
                                        if (nextArtisans[0]?._id) setArtisanId(nextArtisans[0]._id);
                                    }} required disabled={submitting}><option value="">Select an order</option>{refOrders.map((o) => <option key={o._id} value={o._id}>{o.orderNumber} — {o.buyerName}</option>)}</select></label>
                                    <label className="form-field"><span>Product</span><select value={productId} onChange={(e) => setProductId(e.target.value)} required disabled={submitting}><option value="">Select a product</option>{refProducts.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</select></label>
                                    <label className="form-field"><span>Artisan</span><select value={artisanId} onChange={(e) => setArtisanId(e.target.value)} required disabled={submitting}><option value="">{eligibleArtisans.length ? "Select an eligible artisan" : "No artisans in order cluster"}</option>{eligibleArtisans.map((a) => <option key={a._id} value={a._id}>{a.name}</option>)}</select></label>
                                    <label className="form-field"><span>Quantity</span><input type="number" min="1" value={taskQty} onChange={(e) => setTaskQty(e.target.value)} required disabled={submitting} /></label>
                                    <label className="form-field"><span>Piece rate (₹)</span><input type="number" min="0" value={pieceRate} onChange={(e) => setPieceRate(e.target.value)} required disabled={submitting} /></label>
                                    <label className="form-field form-full"><span>Due date</span><input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required disabled={submitting} /></label>
                                </>
                            );
                        })()
                    ) : isQuality ? (
                        editingItem?._id ? (
                            <>
                                <label className="form-field"><span>Product batch</span><input value={editingItem?.batch?.batchNumber || "—"} readOnly disabled /></label>
                                <label className="form-field"><span>Result</span><input value={editingItem?.result || "—"} readOnly disabled /></label>
                                <label className="form-field form-full"><span>Remarks</span><input value={editingItem?.remarks || "—"} readOnly disabled /></label>
                            </>
                        ) : (
                            <>
                                <label className="form-field form-full"><span>Product batch</span><select value={batchId} onChange={(e) => setBatchId(e.target.value)} required disabled={submitting}><option value="">Select a batch awaiting quality</option>{refBatches.filter((b) => b.status === "AWAITING_QUALITY").map((b) => <option key={b._id} value={b._id}>{b.batchNumber}</option>)}</select></label>
                                <label className="form-field"><span>Inspection check</span><input value={checkName} onChange={(e) => setCheckName(e.target.value)} required disabled={submitting} /></label>
                                <label className="form-field"><span>Result</span><select value={checkPassed ? "true" : "false"} onChange={(e) => setCheckPassed(e.target.value === "true")} disabled={submitting}><option value="true">Passed</option><option value="false">Failed / Rework</option></select></label>
                                <label className="form-field form-full"><span>Notes (optional)</span><input value={procNotes} onChange={(e) => setProcNotes(e.target.value)} placeholder="Optional inspection notes" disabled={submitting} /></label>
                            </>
                        )
                    ) : isAttendance ? (
                        <>
                            <label className="form-field form-full"><span>Artisan</span><select value={artisanId} onChange={(e) => setArtisanId(e.target.value)} required disabled={submitting}><option value="">Select an artisan</option>{refArtisans.map((a) => <option key={a._id} value={a._id}>{a.name}</option>)}</select></label>
                            <label className="form-field"><span>Date</span><input type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} required disabled={submitting} /></label>
                            <label className="form-field"><span>Status</span><select value={attStatus} onChange={(e) => setAttStatus(e.target.value)} disabled={submitting}><option value="PRESENT">PRESENT</option><option value="ABSENT">ABSENT</option><option value="LEAVE">LEAVE</option></select></label>
                            <label className="form-field"><span>Completed units</span><input type="number" min="0" step="1" value={completedUnits} onChange={(e) => setCompletedUnits(e.target.value)} required disabled={submitting} /></label>
                            <label className="form-field"><span>Notes (optional)</span><input value={procNotes} onChange={(e) => setProcNotes(e.target.value)} placeholder="Optional notes" disabled={submitting} /></label>
                        </>
                    ) : isDispatch ? (
                        editingItem?._id ? (
                            <>
                                <label className="form-field"><span>Dispatch number</span><input value={editingItem?.dispatchNumber || "—"} readOnly disabled /></label>
                                <label className="form-field"><span>Corporate order</span><input value={editingItem?.order?.orderNumber || "—"} readOnly disabled /></label>
                                <label className="form-field form-full"><span>Product batch</span><input value={Array.isArray(editingItem?.batches) && editingItem.batches.length > 0 ? editingItem.batches.map((b) => b?.batchNumber || b).join(", ") : editingItem?.batch?.batchNumber || "—"} readOnly disabled /></label>
                                <label className="form-field"><span>Carrier</span><input value={editingItem?.carrier || "—"} readOnly disabled /></label>
                                <label className="form-field"><span>Tracking number</span><input value={editingItem?.trackingNumber || editingItem?.trackingReference || "—"} readOnly disabled /></label>
                                <label className="form-field form-full"><span>Status</span><input value={editingItem?.status || "READY"} readOnly disabled /></label>
                            </>
                        ) : (
                            <>
                                <label className="form-field"><span>Dispatch number</span><input value={dispatchNumber} onChange={(e) => setDispatchNumber(e.target.value)} placeholder="e.g. DSP-2401" required disabled={submitting} /></label>
                                <label className="form-field"><span>Corporate order</span><select value={orderId} onChange={(e) => { setOrderId(e.target.value); setBatchId(""); }} required disabled={submitting}><option value="">Select a ready-to-ship order</option>{refOrders.filter((o) => o.status === "READY_TO_SHIP").map((o) => <option key={o._id} value={o._id}>{o.orderNumber} — {o.buyerName}</option>)}</select></label>
                                <label className="form-field form-full"><span>Product batch</span><select value={batchId} onChange={(e) => setBatchId(e.target.value)} required disabled={submitting}><option value="">Select an approved batch</option>{refBatches.filter((b) => b.status === "APPROVED" && (!orderId || String(b.order?._id || b.order) === String(orderId))).map((b) => <option key={b._id} value={b._id}>{b.batchNumber}</option>)}</select></label>
                                <label className="form-field"><span>Carrier</span><input value={carrier} onChange={(e) => setCarrier(e.target.value)} placeholder="e.g. Blue Dart" required disabled={submitting} /></label>
                                <label className="form-field"><span>Tracking number</span><input value={trackingNumber} onChange={(e) => setTrackingNumber(e.target.value)} placeholder="e.g. GRY-240801" required disabled={submitting} /></label>
                            </>
                        )
                    ) : isUsers ? (
                        <>
                            <label className="form-field form-full"><span>Full name</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ananya Rao" required disabled={submitting} /></label>
                            <label className="form-field"><span>Email</span><input type="email" value={userEmail} onChange={(e) => setUserEmail(e.target.value)} placeholder="user@gramya.org" required disabled={submitting} /></label>
                            <label className="form-field"><span>Password</span><input type="password" minLength={8} value={userPassword} onChange={(e) => setUserPassword(e.target.value)} placeholder="At least 8 characters" required disabled={submitting} /></label>
                            <label className="form-field form-full"><span>Role</span><select value={userRole} onChange={(e) => setUserRole(e.target.value)} disabled={submitting}><option value="SUPER_ADMIN">SUPER_ADMIN</option><option value="CLUSTER_MANAGER">CLUSTER_MANAGER</option><option value="PROCUREMENT_MANAGER">PROCUREMENT_MANAGER</option><option value="QUALITY_INSPECTOR">QUALITY_INSPECTOR</option><option value="ARTISAN">ARTISAN</option><option value="CORPORATE_BUYER">CORPORATE_BUYER</option></select></label>
                            {userRole === "CLUSTER_MANAGER" && (
                                <label className="form-field form-full"><span>Assigned cluster</span><select value={cluster} onChange={(e) => setCluster(e.target.value)} required disabled={submitting}><option value="">Select a cluster</option>{clusters.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</select></label>
                            )}
                        </>
                    ) : isBom ? (
                        <>
                            <label className="form-field form-full"><span>Product</span><select value={productId} onChange={(e) => setProductId(e.target.value)} required disabled={submitting}><option value="">Select a product</option>{refProducts.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</select></label>
                            <label className="form-field"><span>Material name</span><input value={materialName} onChange={(e) => setMaterialName(e.target.value)} placeholder="e.g. Coconut shell blanks" required disabled={submitting} /></label>
                            <label className="form-field"><span>Unit</span><input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="e.g. pieces, kg" required disabled={submitting} /></label>
                            <label className="form-field"><span>Qty per unit</span><input type="number" min="0.0001" step="any" value={procQty} onChange={(e) => setProcQty(e.target.value)} required disabled={submitting} /></label>
                            <label className="form-field"><span>Unit cost (₹)</span><input type="number" min="0" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} required disabled={submitting} /></label>
                        </>
                    ) : isBatches ? (
                        <>
                            <label className="form-field"><span>Batch number</span><input value={editingItem?.batchNumber || editingItem?._id?.slice(-6) || "—"} readOnly disabled /></label>
                            <label className="form-field"><span>Order</span><input value={editingItem?.order?.orderNumber || "—"} readOnly disabled /></label>
                            <label className="form-field form-full"><span>Product</span><input value={editingItem?.product?.name || "—"} readOnly disabled /></label>
                            <label className="form-field"><span>Quantity</span><input value={editingItem?.quantity ?? 0} readOnly disabled /></label>
                            <label className="form-field"><span>Status</span><input value={editingItem?.status || "CREATED"} readOnly disabled /></label>
                        </>
                    ) : isEarningsOrPayments ? (
                        <>
                            <label className="form-field form-full"><span>Artisan</span><input value={editingItem?.artisan?.name || "—"} readOnly disabled /></label>
                            <label className="form-field"><span>Approved units</span><input value={editingItem?.units ?? editingItem?.unitsCompleted ?? editingItem?.quantity ?? 0} readOnly disabled /></label>
                            <label className="form-field"><span>Amount</span><input value={formatINR(editingItem?.amount ?? 0)} readOnly disabled /></label>
                            <label className="form-field"><span>Status</span><input value={editingItem?.status || "PENDING_APPROVAL"} readOnly disabled /></label>
                            <label className="form-field"><span>Paid at</span><input value={editingItem?.paidAt ? new Date(editingItem.paidAt).toLocaleString("en-IN") : "Not yet paid"} readOnly disabled /></label>
                        </>
                    ) : (
                        <>
                            <label className="form-field form-full"><span>Artisan name</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Kavitha Devi" required disabled={submitting} /></label>
                            <label className="form-field form-full"><span>Cluster</span><select value={cluster} onChange={(e) => setCluster(e.target.value)} required disabled={submitting}><option value="">Select a cluster</option>{clusters.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</select></label>
                            <label className="form-field"><span>Phone</span><input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="e.g. +91 9876543210" disabled={submitting} /></label>
                            <label className="form-field"><span>Weekly capacity</span><input type="number" min="0" value={weeklyCapacity} onChange={(e) => setWeeklyCapacity(e.target.value)} required disabled={submitting} /></label>
                            <label className="form-field form-full"><span>Skills (comma-separated)</span><input value={skills} onChange={(e) => setSkills(e.target.value)} placeholder="e.g. Palm weaving, Coconut craft" disabled={submitting} /></label>
                            <label className="form-field form-full"><span>Status</span><select value={status} onChange={(e) => setStatus(e.target.value)} disabled={submitting}><option value="ACTIVE">ACTIVE</option><option value="INACTIVE">INACTIVE</option></select></label>
                        </>
                    )}
                    <div className="modal-actions form-full">
                        <button type="button" className="button button-secondary" onClick={onClose} disabled={submitting}>Cancel</button>
                        {isProcurement && editingItem?._id ? (
                            <>
                                {(editingItem.status === "PENDING" || editingItem.status === "PENDING_APPROVAL") && (
                                    <>
                                        <button type="submit" className="button button-secondary" disabled={submitting}>Save</button>
                                        <button type="button" className="button button-secondary" disabled={submitting} onClick={() => onSave({ _action: "reject" })}>Reject</button>
                                        <button type="button" className="button button-primary" disabled={submitting} onClick={() => onSave({ _action: "approve" })}><Check size={16} /> Approve</button>
                                    </>
                                )}
                                {editingItem.status === "APPROVED" && (
                                    <button type="button" className="button button-primary" disabled={submitting} onClick={() => onSave({ _action: "confirm" })}><Check size={16} /> Confirm purchase</button>
                                )}
                                {editingItem.status === "ORDERED" && (
                                    <button type="button" className="button button-primary" disabled={submitting} onClick={() => onSave({ _action: "receive" })}><Check size={16} /> Mark received</button>
                                )}
                            </>
                        ) : isProduction && editingItem?._id ? (
                            <>
                                {["PENDING", "PENDING_APPROVAL", "ASSIGNED"].includes(editingItem.status) && (
                                    <>
                                        <button type="button" className="button button-secondary" disabled={submitting} onClick={() => onSave({ _action: "reject" })}>Reject</button>
                                        <button type="button" className="button button-primary" disabled={submitting} onClick={() => onSave({ _action: "approve" })}><Check size={16} /> Approve</button>
                                    </>
                                )}
                                {["ACTIVE", "IN_PROGRESS"].includes(editingItem.status) && (
                                    <button type="button" className="button button-primary" disabled={submitting} onClick={() => onSave({ _action: "progress" })}><Check size={16} /> Complete progress</button>
                                )}
                            </>
                        ) : moduleId === "earnings" && editingItem?._id ? (
                            <>
                                {editingItem.status === "PENDING_APPROVAL" && (
                                    <>
                                        <button type="button" className="button button-secondary" disabled={submitting} onClick={() => onSave({ _action: "reject" })}>Reject</button>
                                        <button type="button" className="button button-primary" disabled={submitting} onClick={() => onSave({ _action: "approve" })}><Check size={16} /> Approve</button>
                                    </>
                                )}
                                {editingItem.status === "APPROVED" && (
                                    <button type="button" className="button button-primary" disabled={submitting} onClick={() => onSave({ _action: "mark-paid" })}><Check size={16} /> Mark paid</button>
                                )}
                            </>
                        ) : isDispatch && editingItem?._id ? (
                            <>
                                {editingItem.status === "READY" && (
                                    <button type="button" className="button button-primary" disabled={submitting} onClick={() => onSave({ _action: "transition-status", status: "PACKED" })}><Check size={16} /> Mark packed</button>
                                )}
                                {editingItem.status === "PACKED" && (
                                    <button type="button" className="button button-primary" disabled={submitting} onClick={() => onSave({ _action: "transition-status", status: "SHIPPED" })}><Check size={16} /> Mark shipped</button>
                                )}
                                {editingItem.status === "SHIPPED" && (
                                    <button type="button" className="button button-primary" disabled={submitting} onClick={() => onSave({ _action: "transition-status", status: "DELIVERED" })}><Check size={16} /> Mark delivered</button>
                                )}
                            </>
                        ) : isUsers ? (
                            <>
                                <label className="form-field form-full"><span>Full name</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ananya Rao" required disabled={submitting} /></label>
                                <label className="form-field"><span>Email</span><input type="email" value={userEmail} onChange={(e) => setUserEmail(e.target.value)} placeholder="user@gramya.org" required disabled={submitting} /></label>
                                <label className="form-field"><span>Password</span><input type="password" minLength={8} value={userPassword} onChange={(e) => setUserPassword(e.target.value)} placeholder="At least 8 characters" required disabled={submitting} /></label>
                                <label className="form-field form-full"><span>Role</span><select value={userRole} onChange={(e) => setUserRole(e.target.value)} disabled={submitting}><option value="SUPER_ADMIN">SUPER_ADMIN</option><option value="CLUSTER_MANAGER">CLUSTER_MANAGER</option><option value="PROCUREMENT_MANAGER">PROCUREMENT_MANAGER</option><option value="QUALITY_INSPECTOR">QUALITY_INSPECTOR</option><option value="ARTISAN">ARTISAN</option><option value="CORPORATE_BUYER">CORPORATE_BUYER</option></select></label>
                                {userRole === "CLUSTER_MANAGER" && (
                                    <label className="form-field form-full"><span>Assigned cluster</span><select value={cluster} onChange={(e) => setCluster(e.target.value)} required disabled={submitting}><option value="">Select a cluster</option>{clusters.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</select></label>
                                )}
                            </>
                        ) : isBom ? (
                            <>
                                <label className="form-field form-full"><span>Product</span><select value={productId} onChange={(e) => setProductId(e.target.value)} required disabled={submitting}><option value="">Select a product</option>{refProducts.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}</select></label>
                                <label className="form-field"><span>Material name</span><input value={materialName} onChange={(e) => setMaterialName(e.target.value)} placeholder="e.g. Coconut shell blanks" required disabled={submitting} /></label>
                                <label className="form-field"><span>Unit</span><input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="e.g. pieces, kg" required disabled={submitting} /></label>
                                <label className="form-field"><span>Qty per unit</span><input type="number" min="0.0001" step="any" value={procQty} onChange={(e) => setProcQty(e.target.value)} required disabled={submitting} /></label>
                                <label className="form-field"><span>Unit cost (₹)</span><input type="number" min="0" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} required disabled={submitting} /></label>
                            </>
                        ) : isBatches ? (
                            <>
                                <label className="form-field"><span>Batch number</span><input value={editingItem?.batchNumber || editingItem?._id?.slice(-6) || "—"} readOnly disabled /></label>
                                <label className="form-field"><span>Order</span><input value={editingItem?.order?.orderNumber || "—"} readOnly disabled /></label>
                                <label className="form-field form-full"><span>Product</span><input value={editingItem?.product?.name || "—"} readOnly disabled /></label>
                                <label className="form-field"><span>Quantity</span><input value={editingItem?.quantity ?? 0} readOnly disabled /></label>
                                <label className="form-field"><span>Status</span><input value={editingItem?.status || "CREATED"} readOnly disabled /></label>
                            </>
                        ) : isEarningsOrPayments ? (
                            <>
                                <label className="form-field form-full"><span>Artisan</span><input value={editingItem?.artisan?.name || "—"} readOnly disabled /></label>
                                <label className="form-field"><span>Approved units</span><input value={editingItem?.units ?? editingItem?.unitsCompleted ?? editingItem?.quantity ?? 0} readOnly disabled /></label>
                                <label className="form-field"><span>Amount</span><input value={formatINR(editingItem?.amount ?? 0)} readOnly disabled /></label>
                                <label className="form-field"><span>Status</span><input value={editingItem?.status || "PENDING_APPROVAL"} readOnly disabled /></label>
                                <label className="form-field"><span>Paid at</span><input value={editingItem?.paidAt ? new Date(editingItem.paidAt).toLocaleString("en-IN") : "Not yet paid"} readOnly disabled /></label>
                            </>
                        ) : (
                            <button type="submit" className="button button-primary" disabled={submitting}><Check size={16} /> {submitting ? "Saving..." : "Save"}</button>
                        )}
                    </div>
                </form>
            </section>
        </div>
    );
}
