import { useMemo, useState } from "react";
import { ArrowDown, ArrowRight, ArrowUpDown, Boxes, Check, ClipboardCheck, Download, Plus, Search, Users, } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { PageHeader, Panel, StatusBadge } from "../components/ui";
import { useToast } from "../components/Toast";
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
    const currentOrders = readStoredOrders();
    const rows = createRows(moduleId, currentOrders);
    const metrics = metricsFor(moduleId, rows, currentOrders);
    const filteredRows = useMemo(() => {
        const needle = query.trim().toLowerCase();
        const matching = rows.filter((row) => Object.values(row).some((value) => String(value).toLowerCase().includes(needle)));
        if (!sortKey)
            return matching;
        return [...matching].sort((a, b) => String(a[sortKey]).localeCompare(String(b[sortKey]), undefined, { numeric: true }) * (ascending ? 1 : -1));
    }, [rows, query, sortKey, ascending]);
    const pageSize = 8;
    const pages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
    const visibleRows = filteredRows.slice((page - 1) * pageSize, page * pageSize);
    const keys = rows[0] ? Object.keys(rows[0]) : [];
    if (!module)
        return <div className="page"><PageHeader title="Page not found" description="This module is not available in the current workspace." actions={<Link className="button button-primary" to="/dashboard">Back to dashboard <ArrowRight size={15}/></Link>}/></div>;
    const exportRows = () => {
        const csv = [keys.join(","), ...filteredRows.map((row) => keys.map((key) => `"${String(row[key]).replaceAll('"', '""')}"`).join(","))].join("\n");
        const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = `gramya-${moduleId}.csv`;
        link.click();
        URL.revokeObjectURL(url);
        toast(`Exported ${filteredRows.length} ${module.title.toLowerCase()} records.`);
    };
    const mainAction = () => {
        if (["inventory", "capacity", "earnings", "sustainability", "audit", "roles"].includes(moduleId)) {
            exportRows();
            return;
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
        if (moduleId === "dispatch") {
            toast("Dispatch checklist opened. Confirm the quality release before carrier hand-off.", "success");
            return;
        }
        if (moduleId === "impact") {
            toast("Impact passport preview is ready for the flagship order.");
            return;
        }
        toast(`${module.action} is recorded as a demo workflow. Review the current records below.`);
    };
    return (<div className="page module-page">
      <PageHeader eyebrow={`${module.category} · Operations workspace`} title={module.title} description={module.description} actions={<><button className="button button-secondary" onClick={exportRows}><Download size={15}/> Export</button><button className="button button-primary" onClick={mainAction}>{moduleId === "payments" ? <Check size={16}/> : ["inventory", "capacity", "earnings", "sustainability", "audit", "roles"].includes(moduleId) ? <Download size={15}/> : <Plus size={16}/>}{module.action}</button></>}/>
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
            }}/>}
      {moduleId === "quality" && <div className="human-inspection-note"><ClipboardCheck size={16}/><span><strong>Human-led quality</strong> · Image checks can support an inspector, but never approve products automatically.</span><button onClick={mainAction}>Record inspection</button></div>}
      {moduleId === "procurement" && <div className="module-info-banner"><Boxes size={16}/><span>Suggested quantities are derived from the demonstration bill of materials. Purchase requests require authorised approval before supplier orders are created.</span></div>}
      <div className="module-metrics">{metrics.map(([label, value, note], index) => <article className="module-metric-card" key={label}><span className={`module-metric-icon module-metric-icon-${index}`}><ModuleMetricIcon index={index}/></span><span className="module-metric-content"><small>{label}</small><strong>{value}</strong><em>{note}</em></span></article>)}</div>
      <Panel title={moduleId === "inventory" ? "Material stock" : moduleId === "artisans" ? "Artisan directory" : moduleId === "procurement" ? "Suggested purchase requests" : `${module.title} records`} subtitle={`${filteredRows.length} records · synthetic demo data`} className="module-records-panel">
        <div className="module-table-toolbar"><label className="table-search"><Search size={15}/><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder={`Search ${module.title.toLowerCase()}...`}/></label><span><Users size={14}/> Updated 2 minutes ago</span></div>
        <div className="table-scroll"><table className="data-table module-table"><thead><tr>{keys.map((key) => <th key={key}>{key.toUpperCase()} <button className="sort-button" aria-label={`Sort by ${key}`} onClick={() => { setSortKey(key); setAscending(sortKey === key ? !ascending : true); }}><ArrowUpDown size={12}/></button></th>)}<th /></tr></thead><tbody>
          {visibleRows.map((row, rowIndex) => <tr key={`${String(row[keys[0]])}-${rowIndex}`}>{keys.map((key, index) => { const value = String(row[key]); const statusLike = key.toLowerCase().includes("status") || statusNames.has(value); return <td key={key}>{statusLike ? <StatusBadge status={value}/> : index === 0 ? <strong className="module-primary-cell">{value}</strong> : value}</td>; })}<td><button className="icon-button row-view" aria-label={`Open ${String(row[keys[0]])}`} onClick={() => toast(`${String(row[keys[0]])} selected for review.`)}><ArrowRight size={15}/></button></td></tr>)}
          {visibleRows.length === 0 && <tr><td colSpan={keys.length + 1}><div className="empty-state"><Search size={20}/><strong>No records found</strong><span>Try a different search term.</span></div></td></tr>}
        </tbody></table></div>
        <div className="table-pagination"><span>Showing <strong>{filteredRows.length ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, filteredRows.length)}</strong> of <strong>{filteredRows.length}</strong> records</span><div className="pagination-controls"><button className="button button-small button-secondary" disabled={page === 1} onClick={() => setPage(page - 1)}><ArrowLeftIcon /> Previous</button><span className="module-page-number">{page} / {pages}</span><button className="button button-small button-secondary" disabled={page === pages} onClick={() => setPage(page + 1)}>Next <ArrowRight size={14}/></button></div></div>
      </Panel>
      {(inspectionRecorded || attendanceMarked || paymentApproved) && <div className="module-action-success"><Check size={15}/> {inspectionRecorded ? "Human inspection result saved locally." : attendanceMarked ? "Attendance record saved locally." : "Payout approval saved locally. No funds were transferred."}</div>}
      <div className="module-related-links"><span>RELATED WORKFLOWS</span><Link to="/orders">Corporate orders <ArrowRight size={13}/></Link><Link to="/feasibility">Order feasibility <ArrowRight size={13}/></Link><Link to="/copilot">GRAMYA Intelligence <ArrowRight size={13}/></Link></div>
    </div>);
}
function ModuleMetricIcon({ index }) {
    const icons = [Boxes, Users, ClipboardCheck];
    const Icon = icons[index % icons.length];
    return <Icon size={16}/>;
}
function ArrowLeftIcon() {
    return <ArrowDown size={14} className="arrow-left-rotate"/>;
}
function PlanningBanner() {
    const approved = savedPlan();
    return <div className={`planning-banner ${approved ? "planning-banner-approved" : ""}`}><span className="planning-banner-icon">{approved ? <Check size={16}/> : <ClipboardCheck size={16}/>}</span><span><strong>{approved ? `Approved plan · ${approved.orderId}` : "No new feasibility plan approved"}</strong><small>{approved ? `Strategy: ${approved.plan} · ${new Date(approved.approvedAt).toLocaleString("en-IN")}` : "Run a feasibility analysis and approve a plan to add its allocation here."}</small></span><Link className="button button-secondary button-small" to="/feasibility">{approved ? "View analysis" : "Open feasibility"} <ArrowRight size={13}/></Link></div>;
}
function PassportPreview() {
    return <div className="passport-preview"><span className="passport-seal"><Check size={18}/></span><div><span className="eyebrow">PUBLIC IMPACT PASSPORT · DEMO PREVIEW</span><strong>Where craft meets purpose</strong><p>Order GR-2407 · Infosys welcome kit collection · 24 verified artisan participants.</p></div><div className="passport-proof"><span><small>ARTISAN EARNINGS</small><strong>₹1,48,600</strong></span><span><small>TRACEABLE BATCHES</small><strong>4 batches</strong></span></div><button className="button button-primary button-small" onClick={() => window.print()}>Preview passport <ArrowRight size={13}/></button></div>;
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
    return <div className="settings-controls"><div><span><strong>Order risk alerts</strong><small>In-app updates when a commitment needs attention.</small></span><input type="checkbox" checked={notifications} onChange={(event) => setNotifications(event.target.checked)}/></div><div><span><strong>Weekly impact digest</strong><small>Summarise artisan participation and earnings.</small></span><input type="checkbox" checked={digest} onChange={(event) => setDigest(event.target.checked)}/></div>  <button className="button button-primary button-small" onClick={() => onSave({ notifications, digest })}><Check size={14}/> Save preferences</button></div>;
}
