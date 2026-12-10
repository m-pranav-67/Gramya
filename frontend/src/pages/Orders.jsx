import { useCallback, useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { ArrowDown, ArrowUp, ArrowUpWideNarrow, ArrowUpDown, ArrowUpRight, ChevronLeft, ChevronRight, CircleAlert, Download, Eye, Filter, Plus, RefreshCw, Search, X } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { formatINR, formatNumber } from "../data/mockData";
import { v1Api } from "../api/v1Client";
import { exportToExcel } from "../utils/excelExport";
import { useToast } from "../components/Toast";
import { PageHeader, StatusBadge } from "../components/ui";

const pageSize = 6;

const orderSchema = z.object({
  orderNumber: z.string().trim().min(3, "Enter an order number (e.g. ORD-2409)."),
  buyerName: z.string().trim().min(2, "Enter a buyer name."),
  productId: z.string().min(1, "Select an active product."),
  quantity: z.number().int().min(1, "Quantity must be at least one."),
  dueDate: z.string().min(1, "Choose a delivery date."),
  notes: z.string().trim().optional(),
});

const defaultOrderNumber = () => `ORD-${String(Date.now()).slice(-4)}`;

const initialForm = {
  orderNumber: defaultOrderNumber(),
  buyerName: "",
  productId: "",
  quantity: 10,
  dueDate: "2026-12-23",
  notes: "",
};

const formatDate = (isoDate) => {
  if (!isoDate) return "—";
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(date);
};

function mapBackendOrder(order) {
  const lineItems = Array.isArray(order.lineItems) ? order.lineItems : [];
  const totalQty = lineItems.reduce((sum, item) => sum + (item.quantity || 0), 0) || order.quantity || 0;
  const productSummary = lineItems
    .map((item) => item.product?.name)
    .filter(Boolean)
    .join(", ");

  return {
    _id: order._id,
    id: order.orderNumber || order.orderId || order._id,
    buyer: order.buyerName || order.clientName || "—",
    title: productSummary || order.notes || "Corporate order",
    quantity: totalQty,
    value: order.orderValue ?? 0,
    dueRaw: order.dueDate || "",
    due: formatDate(order.dueDate),
    status: order.status || "SUBMITTED",
    notes: order.notes || "",
    estimatedCost: order.estimatedCost ?? 0,
    estimatedMargin: order.estimatedMargin ?? 0,
  };
}

export default function OrdersPage({ buyerOnly = false }) {
  const [queryParams, setQueryParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: pageSize, total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productsError, setProductsError] = useState("");

  const [query, setQuery] = useState(queryParams.get("search") ?? "");
  const [statusFilter, setStatusFilter] = useState("All statuses");
  const [sortBy, setSortBy] = useState("deadline");
  const [sortDirection, setSortDirection] = useState("asc");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [approving, setApproving] = useState(false);
  const [clusters, setClusters] = useState([]);
  const [selectedClusterId, setSelectedClusterId] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);

  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: zodResolver(orderSchema),
    defaultValues: initialForm,
  });

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await v1Api.listOrders({ page, limit: pageSize, status: statusFilter });
      const items = Array.isArray(data?.items) ? data.items : [];
      setOrders(items.map(mapBackendOrder));
      setPagination(data?.pagination || { page, limit: pageSize, total: items.length, pages: 1 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load orders from the server.");
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  const loadProducts = useCallback(async () => {
    setProductsLoading(true);
    setProductsError("");
    try {
      const data = await v1Api.listProducts({ page: 1, limit: 100 });
      const items = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
      setProducts(items.filter((p) => p.isActive !== false));
    } catch (err) {
      setProductsError(err instanceof Error ? err.message : "Failed to load active products.");
    } finally {
      setProductsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
    v1Api.listClusters({ page: 1, limit: 100 })
      .then((data) => {
        const items = Array.isArray(data?.items) ? data.items : [];
        setClusters(items);
        if (items[0]?._id) setSelectedClusterId((prev) => prev || items[0]._id);
      })
      .catch(() => {});
  }, [loadOrders]);

  useEffect(() => {
    if (createOpen && products.length === 0 && !productsLoading) {
      loadProducts();
    }
  }, [createOpen, products.length, productsLoading, loadProducts]);

  const searchParam = queryParams.get("search") ?? "";
  useEffect(() => {
    setQuery(searchParam);
    setPage(1);
  }, [searchParam]);

  const visibleOrders = useMemo(() => {
    const searchText = query.trim().toLowerCase();
    return [...orders]
      .filter((order) => {
        if (!searchText) return true;
        return [order.id, order.buyer, order.title].some((value) =>
          String(value).toLowerCase().includes(searchText)
        );
      })
      .sort((a, b) => {
        const compare = sortBy === "deadline"
          ? new Date(a.dueRaw).getTime() - new Date(b.dueRaw).getTime()
          : (a[sortBy] ?? 0) - (b[sortBy] ?? 0);
        return sortDirection === "asc" ? compare : -compare;
      });
  }, [orders, query, sortBy, sortDirection]);

  const totalPages = Math.max(1, pagination.pages || 1);
  const currentPage = Math.min(page, totalPages);

  const updateQuery = (value) => {
    setQuery(value);
    setPage(1);
    const nextParams = new URLSearchParams(queryParams);
    if (value) nextParams.set("search", value);
    else nextParams.delete("search");
    setQueryParams(nextParams, { replace: true });
  };

  const submitOrder = async (form) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const payload = {
        orderNumber: form.orderNumber,
        buyerName: form.buyerName,
        lineItems: [{ product: form.productId, quantity: form.quantity }],
        dueDate: form.dueDate,
        ...(form.notes ? { notes: form.notes } : {}),
      };
      const result = await v1Api.createOrder(payload);
      const createdId = result?.order?.orderNumber || form.orderNumber;
      reset({ ...initialForm, orderNumber: defaultOrderNumber() });
      setCreateOpen(false);
      setPage(1);
      toast(`Order ${createdId} created successfully.`);
      await loadOrders();
    } catch (err) {
      toast(err instanceof Error ? err.message : "The order could not be created.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const exportCsv = () => {
    const header = "Order ID,Buyer,Description,Quantity,Value,Deadline,Status";
    try {
      exportToExcel({
        rows: visibleOrders.map((order) => ({
          Order: order.id,
          Buyer: order.buyer,
          Title: order.title,
          Quantity: order.quantity,
          "Value (INR)": order.value,
          Due: order.due,
          Status: order.status,
        })),
        moduleName: "Orders",
        sheetName: "Orders",
      });
      toast(`Exported ${visibleOrders.length} orders to Excel (.xlsx).`);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to export orders.", "error");
    }
  };

  const toggleSort = (field) => {
    if (sortBy === field) setSortDirection((direction) => (direction === "asc" ? "desc" : "asc"));
    else {
      setSortBy(field);
      setSortDirection("asc");
    }
  };

  const closeModals = (event) => {
    if (event.target === event.currentTarget) {
      setCreateOpen(false);
      setSelectedOrder(null);
    }
  };

  const filterCount = Number(statusFilter !== "All statuses");

  return (
    <div className="page orders-page">
      <PageHeader
        eyebrow="Business · Order management"
        title={buyerOnly ? "Your orders" : "Corporate orders"}
        description="Manage every commitment from first conversation to final delivery."
        actions={
          <>
            <button className="button button-secondary" onClick={exportCsv} disabled={visibleOrders.length === 0}>
              <Download size={16} /> Export
            </button>
            <button
              className="button button-primary"
              onClick={() => {
                reset({ ...initialForm, orderNumber: defaultOrderNumber() });
                setCreateOpen(true);
              }}
            >
              <Plus size={17} /> Create order
            </button>
          </>
        }
      />

      <section className="order-summary-strip">
        <div>
          <span className="summary-label">ACTIVE ORDERS</span>
          <strong>{String(orders.filter((order) => !["FULFILLED", "CANCELLED"].includes(order.status)).length).padStart(2, "0")}</strong>
          <small>{buyerOnly ? "Your corporate account" : "Current page"}</small>
        </div>
        <span className="summary-separator" />
        <div>
          <span className="summary-label">TOTAL ORDER VALUE</span>
          <strong>{formatINR(orders.reduce((total, order) => total + order.value, 0), true)}</strong>
          <small>Current pipeline</small>
        </div>
        <span className="summary-separator" />
        <div>
          <span className="summary-label">UNITS COMMITTED</span>
          <strong>{formatNumber(orders.reduce((total, order) => total + order.quantity, 0))}</strong>
          <small>Across your order lines</small>
        </div>
        <span className="summary-separator" />
        <div>
          <span className="summary-label">TOTAL RECORDS</span>
          <strong>{String(pagination.total || orders.length).padStart(2, "0")}</strong>
          <small>Backend database</small>
        </div>
      </section>

      <section className="orders-toolbar">
        <label className="table-search">
          <Search size={16} />
          <input
            value={query}
            onChange={(event) => updateQuery(event.target.value)}
            placeholder="Search by order, buyer or product..."
          />
          {query && (
            <button className="icon-button clear-search" aria-label="Clear search" onClick={() => updateQuery("")}>
              <X size={14} />
            </button>
          )}
        </label>
        <label className="filter-select">
          <Filter size={15} />
          <select
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(1);
            }}
          >
            <option>All statuses</option>
            <option value="SUBMITTED">SUBMITTED</option>
            <option value="PLANNING">PLANNING</option>
            <option value="IN_PRODUCTION">IN_PRODUCTION</option>
            <option value="QUALITY_CHECK">QUALITY_CHECK</option>
            <option value="READY_TO_SHIP">READY_TO_SHIP</option>
            <option value="FULFILLED">FULFILLED</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>
        </label>
        <span className="filter-count">{filterCount ? `${filterCount} filter applied` : "Showing all orders"}</span>
      </section>

      <section className="panel orders-table-panel">
        <div className="orders-table-top">
          <div>
            <strong>All orders</strong>
            <span>{visibleOrders.length} results</span>
          </div>
          <button className="icon-button" aria-label="Refresh orders" onClick={loadOrders} disabled={loading}>
            <RefreshCw size={16} />
          </button>
        </div>

        <div className="table-scroll">
          <table className="data-table orders-table">
            <thead>
              <tr>
                <th>ORDER <ArrowUpDown size={12} /></th>
                <th>BUYER</th>
                <th>
                  ORDER VALUE{" "}
                  <button className="sort-button" onClick={() => toggleSort("value")} aria-label="Sort by order value">
                    {sortBy === "value" ? (sortDirection === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} />) : <ArrowUpDown size={12} />}
                  </button>
                </th>
                <th>
                  QUANTITY{" "}
                  <button className="sort-button" onClick={() => toggleSort("quantity")} aria-label="Sort by quantity">
                    {sortBy === "quantity" ? (sortDirection === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} />) : <ArrowUpDown size={12} />}
                  </button>
                </th>
                <th>
                  DEADLINE{" "}
                  <button className="sort-button" onClick={() => toggleSort("deadline")} aria-label="Sort by deadline">
                    {sortBy === "deadline" ? (sortDirection === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} />) : <ArrowUpDown size={12} />}
                  </button>
                </th>
                <th>STATUS</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">
                      <RefreshCw size={20} />
                      <strong>Loading orders...</strong>
                      <span>Fetching corporate orders from the backend.</span>
                    </div>
                  </td>
                </tr>
              )}
              {!loading && error && (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">
                      <CircleAlert size={22} />
                      <strong>Could not load orders</strong>
                      <span>{error}</span>
                      <button className="button button-secondary button-small" onClick={loadOrders}>
                        <RefreshCw size={14} /> Retry
                      </button>
                    </div>
                  </td>
                </tr>
              )}
              {!loading && !error && visibleOrders.map((order) => (
                <tr key={order._id || order.id}>
                  <td>
                    <button className="table-id-button" onClick={() => setSelectedOrder(order)}>
                      {order.id}
                    </button>
                  </td>
                  <td>
                    <span className="buyer-cell">
                      <span className={`buyer-logo buyer-${order.buyer.toLowerCase().replaceAll(/[^a-z]/g, "").slice(0, 5)}`}>
                        {order.buyer.slice(0, 1)}
                      </span>
                      <span>
                        <strong>{order.buyer}</strong>
                        <small>{order.title}</small>
                      </span>
                    </span>
                  </td>
                  <td className="money-cell">{formatINR(order.value)}</td>
                  <td>
                    {formatNumber(order.quantity)} <span className="table-muted">units</span>
                  </td>
                  <td>
                    <span className="table-primary">{order.due}</span>
                  </td>
                  <td>
                    <StatusBadge status={order.status} />
                  </td>
                  <td>
                    <button className="icon-button row-view" aria-label={`View ${order.id}`} onClick={() => setSelectedOrder(order)}>
                      <Eye size={16} />
                    </button>
                  </td>
                </tr>
              ))}
              {!loading && !error && visibleOrders.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">
                      <Search size={22} />
                      <strong>No matching orders</strong>
                      <span>Try changing your search or filters, or create a new order.</span>
                      {(query || statusFilter !== "All statuses") && (
                        <button
                          className="text-button"
                          onClick={() => {
                            updateQuery("");
                            setStatusFilter("All statuses");
                          }}
                        >
                          Clear all filters
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="table-pagination">
          <span>
            Showing <strong>{pagination.total ? (currentPage - 1) * pageSize + 1 : 0}–{Math.min(currentPage * pageSize, pagination.total)}</strong> of <strong>{pagination.total}</strong> orders
          </span>
          <div className="pagination-controls">
            <button className="button button-small button-secondary" disabled={currentPage === 1 || loading} onClick={() => setPage(currentPage - 1)}>
              <ChevronLeft size={15} /> Previous
            </button>
            {Array.from({ length: totalPages }, (_, index) => (
              <button
                key={index}
                className={`page-number ${currentPage === index + 1 ? "page-number-active" : ""}`}
                onClick={() => setPage(index + 1)}
                disabled={loading}
              >
                {index + 1}
              </button>
            ))}
            <button className="button button-small button-secondary" disabled={currentPage === totalPages || loading} onClick={() => setPage(currentPage + 1)}>
              Next <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </section>

      {createOpen && (
        <div className="modal-backdrop" onMouseDown={closeModals}>
          <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="create-order-title">
            <div className="modal-heading">
              <div>
                <span className="eyebrow">BUSINESS · NEW COMMITMENT</span>
                <h2 id="create-order-title">Create corporate order</h2>
                <p>Submit a new order directly to the GRAMYA backend.</p>
              </div>
              <button className="icon-button" aria-label="Close dialog" onClick={() => setCreateOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form className="form-grid" onSubmit={handleSubmit(submitOrder)}>
              <label className="form-field">
                <span>Order number</span>
                <input placeholder="e.g. ORD-2409" {...register("orderNumber")} />
                {errors.orderNumber && <small className="field-error">{errors.orderNumber.message}</small>}
              </label>
              <label className="form-field">
                <span>Corporate buyer</span>
                <input placeholder="e.g. Aster & Co." {...register("buyerName")} />
                {errors.buyerName && <small className="field-error">{errors.buyerName.message}</small>}
              </label>
              <label className="form-field form-full">
                <span>Product</span>
                <select {...register("productId")} disabled={productsLoading}>
                  <option value="">
                    {productsLoading ? "Loading active products..." : "Select an active product"}
                  </option>
                  {products.map((product) => (
                    <option key={product._id} value={product._id}>
                      {product.name} {product.sku ? `(${product.sku})` : ""}
                    </option>
                  ))}
                </select>
                {productsError && (
                  <small className="field-error">
                    {productsError}{" "}
                    <button type="button" className="text-button" onClick={loadProducts}>Retry</button>
                  </small>
                )}
                {errors.productId && <small className="field-error">{errors.productId.message}</small>}
              </label>
              <label className="form-field">
                <span>Quantity</span>
                <input type="number" min="1" {...register("quantity", { valueAsNumber: true })} />
                {errors.quantity && <small className="field-error">{errors.quantity.message}</small>}
              </label>
              <label className="form-field">
                <span>Delivery deadline</span>
                <input type="date" {...register("dueDate")} />
                {errors.dueDate && <small className="field-error">{errors.dueDate.message}</small>}
              </label>
              <label className="form-field form-full">
                <span>Notes (optional)</span>
                <input placeholder="e.g. Custom packaging or delivery instructions" {...register("notes")} />
              </label>
              <div className="modal-actions form-full">
                <button type="button" className="button button-secondary" onClick={() => setCreateOpen(false)} disabled={submitting}>
                  Cancel
                </button>
                <button type="submit" className="button button-primary" disabled={submitting || productsLoading}>
                  <Plus size={16} /> {submitting ? "Creating..." : "Create order"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {selectedOrder && (
        <div className="modal-backdrop" onMouseDown={closeModals}>
          <section className="modal-card order-detail-modal" role="dialog" aria-modal="true" aria-labelledby="order-detail-title">
            <div className="modal-heading">
              <div>
                <span className="eyebrow">{selectedOrder.id} · CORPORATE ORDER</span>
                <h2 id="order-detail-title">{selectedOrder.buyer}</h2>
                <p>{selectedOrder.title}</p>
              </div>
              <button className="icon-button" aria-label="Close dialog" onClick={() => setSelectedOrder(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="order-detail-badges">
              <StatusBadge status={selectedOrder.status} />
            </div>
            <div className="order-detail-grid">
              <div><span>Order value</span><strong>{formatINR(selectedOrder.value)}</strong></div>
              <div><span>Quantity</span><strong>{formatNumber(selectedOrder.quantity)} units</strong></div>
              <div><span>Delivery deadline</span><strong>{selectedOrder.due}</strong></div>
              <div><span>Estimated cost</span><strong>{formatINR(selectedOrder.estimatedCost)}</strong></div>
            </div>
            <div className="detail-callout">
              <ArrowUpRight size={16} />
              <span>Next step: review feasibility and confirm artisan-cluster allocation.</span>
            </div>
            {["SUPER_ADMIN", "CLUSTER_MANAGER"].includes(String(localStorage.getItem("gramya.role") || "").toUpperCase().replace(/\s+/g, "_")) && ["SUBMITTED", "PLANNING"].includes(String(selectedOrder.status || "").toUpperCase()) && (
              <label className="form-field form-full" style={{ marginTop: "0.75rem" }}>
                <span>Assign cluster</span>
                <select value={selectedClusterId} onChange={(e) => setSelectedClusterId(e.target.value)} disabled={approving}>
                  <option value="">Select a cluster</option>
                  {clusters.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                </select>
              </label>
            )}
            <div className="modal-actions">
              <button className="button button-secondary" onClick={() => setSelectedOrder(null)} disabled={approving}>Close</button>
              {["SUPER_ADMIN", "CLUSTER_MANAGER"].includes(String(localStorage.getItem("gramya.role") || "").toUpperCase().replace(/\s+/g, "_")) && ["SUBMITTED", "PLANNING"].includes(String(selectedOrder.status || "").toUpperCase()) && (
                <button
                  className="button button-secondary"
                  disabled={approving || !selectedClusterId}
                  onClick={async () => {
                    if (approving || !selectedClusterId) return;
                    setApproving(true);
                    try {
                      await v1Api.approveOrderAllocation(selectedOrder._id, { cluster: selectedClusterId });
                      toast(`Allocation approved for ${selectedOrder.id}.`);
                      setSelectedOrder(null);
                      await loadOrders();
                    } catch (err) {
                      toast(err instanceof Error ? err.message : "Could not approve allocation.", "error");
                    } finally {
                      setApproving(false);
                    }
                  }}
                >
                  {approving ? "Approving..." : "Approve allocation"}
                </button>
              )}
              <button className="button button-primary" onClick={() => { setSelectedOrder(null); navigate("/feasibility"); }}>
                Open feasibility <ArrowUpRight size={15} />
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
