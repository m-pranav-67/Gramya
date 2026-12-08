import { useEffect, useMemo, useState, type FormEvent } from "react";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpWideNarrow,
  ArrowUpDown,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Download,
  Eye,
  Filter,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { formatINR, formatNumber, readStoredOrders, saveOrders, type Order } from "../data/mockData";
import { useToast } from "../components/Toast";
import { PageHeader, StatusBadge } from "../components/ui";

const pageSize = 6;

const orderSchema = z.object({
  buyer: z.string().min(2, "Choose or enter a buyer name."),
  title: z.string().min(3, "Enter a short order description."),
  quantity: z.number().int().min(1, "Quantity must be at least one."),
  unitPrice: z.number().min(1, "Unit price must be greater than zero."),
  due: z.string().min(1, "Choose a delivery date."),
});

type OrderForm = z.infer<typeof orderSchema>;

const initialForm: OrderForm = {
  buyer: "",
  title: "",
  quantity: 100,
  unitPrice: 1250,
  due: "2026-12-23",
};

const dateLabel = (isoDate: string) => {
  const date = new Date(`${isoDate}T12:00:00`);
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(date);
};

export default function OrdersPage({ buyerOnly = false }: { buyerOnly?: boolean }) {
  const [queryParams, setQueryParams] = useSearchParams();
  const navigate = useNavigate();
  const [savedOrders, setSavedOrders] = useState(readStoredOrders);
  const [query, setQuery] = useState(queryParams.get("search") ?? "");
  const [statusFilter, setStatusFilter] = useState("All statuses");
  const [riskFilter, setRiskFilter] = useState("All risk");
  const [sortBy, setSortBy] = useState<"deadline" | "value" | "quantity">("deadline");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const toast = useToast();
  const { register, handleSubmit, reset, formState: { errors } } = useForm<OrderForm>({
    resolver: zodResolver(orderSchema),
    defaultValues: initialForm,
  });
  const searchParam = queryParams.get("search") ?? "";

  useEffect(() => {
    setQuery(searchParam);
    setPage(1);
  }, [searchParam]);

  const scopedOrders = buyerOnly ? savedOrders.filter((order) => order.buyer === "Aster & Co.") : savedOrders;
  const visibleOrders = useMemo(() => {
    const searchText = query.trim().toLowerCase();
    return [...scopedOrders]
      .filter((order) => {
        const matchesQuery = !searchText || [order.id, order.buyer, order.title].some((value) => value.toLowerCase().includes(searchText));
        const matchesStatus = statusFilter === "All statuses" || order.status === statusFilter;
        const matchesRisk = riskFilter === "All risk" || order.risk === riskFilter;
        return matchesQuery && matchesStatus && matchesRisk;
      })
      .sort((a, b) => {
        const compare = sortBy === "deadline"
          ? new Date(a.due).getTime() - new Date(b.due).getTime()
          : a[sortBy] - b[sortBy];
        return sortDirection === "asc" ? compare : -compare;
      });
  }, [scopedOrders, query, statusFilter, riskFilter, sortBy, sortDirection]);

  const pages = Math.max(1, Math.ceil(visibleOrders.length / pageSize));
  const currentPage = Math.min(page, pages);
  const pagedOrders = visibleOrders.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const updateQuery = (value: string) => {
    setQuery(value);
    setPage(1);
    const nextParams = new URLSearchParams(queryParams);
    if (value) nextParams.set("search", value);
    else nextParams.delete("search");
    setQueryParams(nextParams, { replace: true });
  };

  const submitOrder = (form: OrderForm) => {
    const nextOrder: Order = {
      id: `GR-${String(Date.now()).slice(-4)}`,
      buyer: form.buyer,
      title: form.title,
      quantity: form.quantity,
      value: form.quantity * form.unitPrice,
      due: dateLabel(form.due),
      status: "Planning",
      risk: "Low",
      progress: 0,
    };
    const nextOrders = [nextOrder, ...savedOrders];
    try {
      saveOrders(nextOrders);
      setSavedOrders(nextOrders);
      reset(initialForm);
      setCreateOpen(false);
      setPage(1);
      toast(`Order ${nextOrder.id} created successfully.`);
    } catch (error) {
      toast(error instanceof Error ? error.message : "The order could not be saved.", "error");
    }
  };

  const exportCsv = () => {
    const header = "Order ID,Buyer,Description,Quantity,Value,Deadline,Status,Risk";
    const rows = visibleOrders.map((order) =>
      [order.id, order.buyer, order.title, order.quantity, order.value, order.due, order.status, order.risk]
        .map((value) => `"${String(value).replaceAll('"', '""')}"`)
        .join(","),
    );
    const url = URL.createObjectURL(new Blob([[header, ...rows].join("\n")], { type: "text/csv" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "gramya-orders.csv";
    anchor.click();
    URL.revokeObjectURL(url);
    toast(`Exported ${visibleOrders.length} orders to CSV.`);
  };

  const toggleSort = (field: typeof sortBy) => {
    if (sortBy === field) setSortDirection((direction) => direction === "asc" ? "desc" : "asc");
    else {
      setSortBy(field);
      setSortDirection("asc");
    }
  };

  const closeModals = (event: FormEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) {
      setCreateOpen(false);
      setSelectedOrder(null);
    }
  };

  const filterCount = Number(statusFilter !== "All statuses") + Number(riskFilter !== "All risk");

  return (
    <div className="page orders-page">
      <PageHeader
        eyebrow="Business · Order management"
        title={buyerOnly ? "Your orders" : "Corporate orders"}
        description="Manage every commitment from first conversation to final delivery."
        actions={
          <>
            <button className="button button-secondary" onClick={exportCsv}><Download size={16} /> Export</button>
            <button className="button button-primary" onClick={() => { reset({ ...initialForm, buyer: buyerOnly ? "Aster & Co." : "" }); setCreateOpen(true); }}><Plus size={17} /> Create order</button>
          </>
        }
      />

      <section className="order-summary-strip">
        <div><span className="summary-label">ACTIVE ORDERS</span><strong>{String(scopedOrders.filter((order) => order.status !== "Ready to ship").length).padStart(2, "0")}</strong><small>{buyerOnly ? "Your corporate account" : "Across 6 corporate buyers"}</small></div>
        <span className="summary-separator" />
        <div><span className="summary-label">TOTAL ORDER VALUE</span><strong>{formatINR(scopedOrders.reduce((total, order) => total + order.value, 0), true)}</strong><small>Current pipeline</small></div>
        <span className="summary-separator" />
        <div><span className="summary-label">UNITS COMMITTED</span><strong>{formatNumber(scopedOrders.reduce((total, order) => total + order.quantity, 0))}</strong><small>Across your order lines</small></div>
        <span className="summary-separator" />
        <div className="summary-alert"><span className="summary-label">NEEDS ATTENTION</span><strong>{String(scopedOrders.filter((order) => order.risk === "High").length).padStart(2, "0")}</strong><small><CircleAlert size={13} /> At-risk orders</small></div>
      </section>

      <section className="orders-toolbar">
        <label className="table-search">
          <Search size={16} />
          <input value={query} onChange={(event) => updateQuery(event.target.value)} placeholder="Search by order, buyer or product..." />
          {query && <button className="icon-button clear-search" aria-label="Clear search" onClick={() => updateQuery("")}><X size={14} /></button>}
        </label>
        <label className="filter-select"><Filter size={15} /><select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}><option>All statuses</option><option>Planning</option><option>In production</option><option>Quality check</option><option>Ready to ship</option></select></label>
        <label className="filter-select"><SlidersHorizontal size={15} /><select value={riskFilter} onChange={(event) => { setRiskFilter(event.target.value); setPage(1); }}><option>All risk</option><option>High</option><option>Medium</option><option>Low</option></select></label>
        <span className="filter-count">{filterCount ? `${filterCount} filters applied` : "Showing all orders"}</span>
      </section>

      <section className="panel orders-table-panel">
        <div className="orders-table-top"><div><strong>All orders</strong><span>{visibleOrders.length} results</span></div><button className="icon-button" aria-label="More table options"><ArrowUpWideNarrow size={16} /></button></div>
        <div className="table-scroll">
          <table className="data-table orders-table">
            <thead>
              <tr>
                <th>ORDER <button className="sort-button" aria-label="Sort by order ID"><ArrowUpDown size={12} /></button></th>
                <th>BUYER</th>
                <th>ORDER VALUE <button className="sort-button" onClick={() => toggleSort("value")} aria-label="Sort by order value">{sortBy === "value" ? sortDirection === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} /> : <ArrowUpDown size={12} />}</button></th>
                <th>QUANTITY <button className="sort-button" onClick={() => toggleSort("quantity")} aria-label="Sort by quantity">{sortBy === "quantity" ? sortDirection === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} /> : <ArrowUpDown size={12} />}</button></th>
                <th>DEADLINE <button className="sort-button" onClick={() => toggleSort("deadline")} aria-label="Sort by deadline">{sortBy === "deadline" ? sortDirection === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} /> : <ArrowUpDown size={12} />}</button></th>
                <th>PRODUCTION</th>
                <th>RISK</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {pagedOrders.map((order) => (
                <tr key={order.id} className={order.id === "GR-2408" ? "flagship-row" : ""}>
                  <td><button className="table-id-button" onClick={() => setSelectedOrder(order)}>{order.id}</button>{order.id === "GR-2408" && <span className="flagship-tag">FLAGSHIP</span>}</td>
                  <td><span className="buyer-cell"><span className={`buyer-logo buyer-${order.buyer.toLowerCase().replaceAll(/[^a-z]/g, "").slice(0, 5)}`}>{order.buyer.slice(0, 1)}</span><span><strong>{order.buyer}</strong><small>{order.title}</small></span></span></td>
                  <td className="money-cell">{formatINR(order.value)}</td>
                  <td>{formatNumber(order.quantity)} <span className="table-muted">units</span></td>
                  <td><span className="table-primary">{order.due}</span><small className={`deadline-hint ${order.risk === "High" ? "deadline-risk" : ""}`}>{order.risk === "High" ? "At risk" : order.id === "GR-2408" ? "15 days left" : "On schedule"}</small></td>
                  <td><div className="order-progress"><span className="order-progress-track"><i style={{ width: `${order.progress}%` }} /></span><small>{order.progress}%</small></div><small className="table-secondary">{order.status}</small></td>
                  <td><StatusBadge status={order.risk} /></td>
                  <td><button className="icon-button row-view" aria-label={`View ${order.id}`} onClick={() => setSelectedOrder(order)}><Eye size={16} /></button></td>
                </tr>
              ))}
              {pagedOrders.length === 0 && <tr><td colSpan={8}><div className="empty-state"><Search size={22} /><strong>No matching orders</strong><span>Try changing your search or filters.</span><button className="text-button" onClick={() => { updateQuery(""); setStatusFilter("All statuses"); setRiskFilter("All risk"); }}>Clear all filters</button></div></td></tr>}
            </tbody>
          </table>
        </div>
        <div className="table-pagination">
          <span>Showing <strong>{visibleOrders.length ? (currentPage - 1) * pageSize + 1 : 0}–{Math.min(currentPage * pageSize, visibleOrders.length)}</strong> of <strong>{visibleOrders.length}</strong> orders</span>
          <div className="pagination-controls">
            <button className="button button-small button-secondary" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}><ChevronLeft size={15} /> Previous</button>
            {Array.from({ length: pages }, (_, index) => <button key={index} className={`page-number ${currentPage === index + 1 ? "page-number-active" : ""}`} onClick={() => setPage(index + 1)}>{index + 1}</button>)}
            <button className="button button-small button-secondary" disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}>Next <ChevronRight size={15} /></button>
          </div>
        </div>
      </section>

      {createOpen && (
        <div className="modal-backdrop" onMouseDown={closeModals}>
          <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="create-order-title">
            <div className="modal-heading"><div><span className="eyebrow">BUSINESS · NEW COMMITMENT</span><h2 id="create-order-title">Create corporate order</h2><p>Start with the buyer and delivery basics. You can configure products next.</p></div><button className="icon-button" aria-label="Close dialog" onClick={() => setCreateOpen(false)}><X size={18} /></button></div>
            <form className="form-grid" onSubmit={handleSubmit(submitOrder)}>
              <label className="form-field form-full"><span>Corporate buyer</span><input placeholder="e.g. Aster & Co." readOnly={buyerOnly} {...register("buyer")} />{errors.buyer && <small className="field-error">{errors.buyer.message}</small>}</label>
              <label className="form-field form-full"><span>Order description</span><input placeholder="e.g. Custom employee welcome hampers" {...register("title")} />{errors.title && <small className="field-error">{errors.title.message}</small>}</label>
              <label className="form-field"><span>Quantity</span><input type="number" min="1" {...register("quantity", { valueAsNumber: true })} />{errors.quantity && <small className="field-error">{errors.quantity.message}</small>}</label>
              <label className="form-field"><span>Price per unit (₹)</span><input type="number" min="1" {...register("unitPrice", { valueAsNumber: true })} />{errors.unitPrice && <small className="field-error">{errors.unitPrice.message}</small>}</label>
              <label className="form-field form-full"><span>Delivery deadline</span><input type="date" {...register("due")} />{errors.due && <small className="field-error">{errors.due.message}</small>}</label>
              <div className="modal-actions form-full"><button type="button" className="button button-secondary" onClick={() => setCreateOpen(false)}>Cancel</button><button type="submit" className="button button-primary"><Plus size={16} /> Create order</button></div>
            </form>
          </section>
        </div>
      )}

      {selectedOrder && (
        <div className="modal-backdrop" onMouseDown={closeModals}>
          <section className="modal-card order-detail-modal" role="dialog" aria-modal="true" aria-labelledby="order-detail-title">
            <div className="modal-heading"><div><span className="eyebrow">{selectedOrder.id} · CORPORATE ORDER</span><h2 id="order-detail-title">{selectedOrder.buyer}</h2><p>{selectedOrder.title}</p></div><button className="icon-button" aria-label="Close dialog" onClick={() => setSelectedOrder(null)}><X size={18} /></button></div>
            <div className="order-detail-badges"><StatusBadge status={selectedOrder.status} /><StatusBadge status={selectedOrder.risk} /></div>
            <div className="order-detail-grid"><div><span>Order value</span><strong>{formatINR(selectedOrder.value)}</strong></div><div><span>Quantity</span><strong>{formatNumber(selectedOrder.quantity)} units</strong></div><div><span>Delivery deadline</span><strong>{selectedOrder.due}</strong></div><div><span>Production progress</span><strong>{selectedOrder.progress}%</strong></div></div>
            <div className="detail-progress-track"><span style={{ width: `${selectedOrder.progress}%` }} /></div>
            <div className="detail-callout"><ArrowUpRight size={16} /><span>Next step: review feasibility and confirm artisan-cluster allocation.</span></div>
            <div className="modal-actions"><button className="button button-secondary" onClick={() => setSelectedOrder(null)}>Close</button><button className="button button-primary" onClick={() => { setSelectedOrder(null); navigate("/feasibility"); }}>Open feasibility <ArrowUpRight size={15} /></button></div>
          </section>
        </div>
      )}
    </div>
  );
}
