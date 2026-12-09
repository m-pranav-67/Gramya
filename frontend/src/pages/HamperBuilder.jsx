import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, ChevronDown, CirclePlus, Gift, Leaf, Minus, Package, Plus, Recycle, RefreshCw, RotateCcw, ShoppingBag, Sparkles, Trash2, } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHeader, Panel } from "../components/ui";
import { useToast } from "../components/Toast";
import { v1Api } from "../api/v1Client";
import { formatINR } from "../data/mockData";
const packagingChoices = [
    { name: "Recycled kraft keepsake box", price: 180, note: "Recycled paper · natural jute tie" },
    { name: "Handwoven palm basket", price: 420, note: "Palm leaf · reusable storage" },
    { name: "Cotton drawstring gift bag", price: 120, note: "Handloom cotton · reusable" },
];
export default function HamperBuilderPage() {
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [lines, setLines] = useState([]);
    const [packaging, setPackaging] = useState(packagingChoices[0].name);
    const [hamperCount, setHamperCount] = useState(100);
    const [buyer, setBuyer] = useState("Aster & Co.");
    const [message, setMessage] = useState("A little craft. A lasting impact.");
    const [brandMark, setBrandMark] = useState(true);
    const [category, setCategory] = useState("All products");
    const navigate = useNavigate();
    const toast = useToast();

    const loadProducts = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const data = await v1Api.listProducts({ page: 1, limit: 100 });
            const items = (Array.isArray(data?.items) ? data.items : [])
                .filter((p) => p.isActive !== false)
                .map((p) => ({
                    id: p._id,
                    name: p.name,
                    category: p.category || "Handicraft",
                    price: p.unitPrice ?? p.unitSellingPrice ?? 0,
                }));
            setProducts(items);
            if (items.length > 0 && lines.length === 0) {
                setLines([{ productId: items[0].id, quantity: 1 }]);
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : "Failed to load products.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadProducts();
    }, [loadProducts]);
    const selectedPackaging = packagingChoices.find((item) => item.name === packaging) ?? packagingChoices[0];
    const hamperSubtotal = useMemo(() => lines.reduce((total, line) => {
        const product = products.find((item) => item.id === line.productId);
        return total + (product?.price ?? 0) * line.quantity;
    }, 0), [lines]);
    const unitPrice = hamperSubtotal + selectedPackaging.price + (brandMark ? 45 : 0);
    const orderTotal = unitPrice * hamperCount;
    const filteredProducts = products.filter((product) => category === "All products" || product.category === category);
    const addProduct = (productId) => {
        setLines((current) => {
            const existing = current.find((line) => line.productId === productId);
            return existing
                ? current.map((line) => line.productId === productId ? { ...line, quantity: line.quantity + 1 } : line)
                : [...current, { productId, quantity: 1 }];
        });
    };
    const changeQuantity = (productId, delta) => {
        setLines((current) => current
            .map((line) => line.productId === productId ? { ...line, quantity: line.quantity + delta } : line)
            .filter((line) => line.quantity > 0));
    };
    const createOrder = async () => {
        if (submitting) return;
        if (!buyer.trim()) {
            toast("Add a corporate buyer before creating the order.", "error");
            return;
        }
        if (!lines.length) {
            toast("Add at least one handcrafted product to the hamper.", "error");
            return;
        }
        setSubmitting(true);
        try {
            const orderNumber = `ORD-HB-${String(Date.now()).slice(-4)}`;
            const payload = {
                orderNumber,
                buyerName: buyer.trim(),
                lineItems: lines.map((line) => ({
                    product: line.productId,
                    quantity: Math.max(1, Number(line.quantity) * Number(hamperCount)),
                })),
                dueDate: "2026-12-30",
                notes: `Custom hamper (${selectedPackaging.name})${message ? ` · ${message}` : ""}`,
            };
            await v1Api.createOrder(payload);
            toast(`Hamper order ${orderNumber} created in MongoDB Atlas.`);
            navigate("/orders");
        }
        catch (err) {
            toast(err instanceof Error ? err.message : "The hamper order could not be saved.", "error");
        } finally {
            setSubmitting(false);
        }
    };
    return (<div className="page hamper-page">
      <PageHeader eyebrow="Business · Custom gifting" title="Hamper builder" description="Bring thoughtful artisan-made pieces together in a gift with purpose." actions={<button className="button button-secondary" onClick={() => { setLines([]); setPackaging(packagingChoices[0].name); setHamperCount(1000); toast("Hamper configuration reset."); }}><RotateCcw size={15}/> Reset builder</button>}/>

      <div className="builder-progress">
        <div className="builder-step builder-step-active"><span>01</span><strong>Choose craft</strong><i /></div>
        <div className="builder-step builder-step-active"><span>02</span><strong>Make it yours</strong><i /></div>
        <div className="builder-step"><span>03</span><strong>Review & create</strong></div>
        <span className="builder-demo-label"><Sparkles size={13}/> LIVE PRICE ESTIMATE</span>
      </div>

      <div className="hamper-layout">
        <div className="hamper-config">
          <Panel title="Choose handcrafted pieces" subtitle="Thoughtfully made across our artisan collectives." className="product-picker-panel">
            <div className="picker-controls"><label className="filter-select"><span>Collection</span><select value={category} onChange={(event) => setCategory(event.target.value)}><option>All products</option>{[...new Set(products.map((item) => item.category))].map((item) => <option key={item}>{item}</option>)}</select><ChevronDown size={14}/></label><span>{filteredProducts.length} crafts</span></div>
            <div className="craft-product-grid">
              {filteredProducts.map((product) => {
            const inHamper = lines.some((line) => line.productId === product.id);
            return <article className="craft-product-card" key={product.id}>
                  <div className="craft-product-art" style={{ "--product-color": product.color }}>
                    <span className="craft-product-type">{product.category}</span><div className="craft-product-illustration"><Package size={31} strokeWidth={1.2}/></div><span className="craft-product-code">{product.id}</span>
                  </div>
                  <div className="craft-product-info"><strong>{product.name}</strong><span>{formatINR(product.price)} <small>per piece</small></span></div>
                  <button className={`button ${inHamper ? "button-added" : "button-secondary"} add-craft-button`} onClick={() => addProduct(product.id)}>{inHamper ? <><Check size={14}/> Add another</> : <><CirclePlus size={14}/> Add to hamper</>}</button>
                </article>;
        })}
            </div>
          </Panel>

          <Panel title="Packaging & personalisation" subtitle="The details that make this gift uniquely yours." className="packaging-panel">
            <div className="packaging-options">
              {packagingChoices.map((choice, index) => <button className={`packaging-option ${packaging === choice.name ? "packaging-selected" : ""}`} key={choice.name} onClick={() => setPackaging(choice.name)}>
                <span className={`packaging-art packaging-art-${index}`}><Package size={21}/></span><span className="packaging-copy"><strong>{choice.name}</strong><small>{choice.note}</small><b>{formatINR(choice.price)} <small>/ hamper</small></b></span><span className="plan-radio">{packaging === choice.name && <i />}</span>
              </button>)}
            </div>
            <div className="personalisation-fields">
              <label className="form-field"><span>Corporate buyer</span><input value={buyer} onChange={(event) => setBuyer(event.target.value)} placeholder="Company name"/></label>
              <label className="form-field"><span>Personal message <small>(optional)</small></span><input value={message} maxLength={70} onChange={(event) => setMessage(event.target.value)} placeholder="Add a note inside each hamper"/><small className="character-count">{message.length}/70 characters</small></label>
              <label className="toggle-setting"><span className="toggle-icon"><ShoppingBag size={16}/></span><span><strong>Include corporate brand mark</strong><small>Printed on the gift sleeve · +₹45 / hamper</small></span><input type="checkbox" checked={brandMark} onChange={(event) => setBrandMark(event.target.checked)}/><i className="toggle-switch"/></label>
            </div>
          </Panel>
        </div>

        <aside className="hamper-preview-column">
          <Panel title="Your hamper" subtitle="A live look at what you’re creating." className="hamper-preview-panel">
            <div className="hamper-illustration">
              <div className="hamper-preview-background"><div className="hamper-box"><span className="hamper-box-ribbon"/><span className="hamper-box-stamp"><SproutIcon />GRAMYA</span><span className="hamper-box-pattern"/></div><span className="preview-leaf preview-leaf-one"/><span className="preview-leaf preview-leaf-two"/><span className="preview-stem"/></div>
              <div className="preview-caption"><span><Recycle size={14}/> Mindfully made</span><span>South India · 3 craft clusters</span></div>
            </div>
            <div className="preview-lines-heading"><strong>Inside the hamper</strong><span>{lines.reduce((total, line) => total + line.quantity, 0)} pieces</span></div>
            <div className="hamper-lines">
              {lines.length ? lines.map((line) => {
            const product = products.find((item) => item.id === line.productId);
            if (!product)
                return null;
            return <div className="hamper-line" key={line.productId}><span className="line-product-dot" style={{ backgroundColor: product.color }}><Package size={14}/></span><span className="line-product-copy"><strong>{product.name}</strong><small>{formatINR(product.price)} / piece</small></span><span className="quantity-control"><button aria-label={`Remove one ${product.name}`} onClick={() => changeQuantity(product.id, -1)}><Minus size={12}/></button><strong>{line.quantity}</strong><button aria-label={`Add one ${product.name}`} onClick={() => changeQuantity(product.id, 1)}><Plus size={12}/></button></span><button className="icon-button line-remove" aria-label={`Remove ${product.name}`} onClick={() => setLines((current) => current.filter((entry) => entry.productId !== product.id))}><Trash2 size={14}/></button></div>;
        }) : <div className="empty-hamper"><Gift size={20}/><span>Your hamper is waiting for its first craft.</span></div>}
            </div>
            {message && <div className="preview-message"><span>YOUR MESSAGE</span><em>“{message}”</em></div>}
            <div className="price-breakdown">
              <div><span>Handcrafted products</span><strong>{formatINR(hamperSubtotal)}</strong></div>
              <div><span>Packaging</span><strong>{formatINR(selectedPackaging.price)}</strong></div>
              <div><span>Brand sleeve</span><strong>{brandMark ? formatINR(45) : "—"}</strong></div>
              <div className="price-per-hamper"><span>Estimated price per hamper</span><strong>{formatINR(unitPrice)}</strong></div>
            </div>
            <label className="quantity-order-field"><span>Number of hampers</span><input type="number" min="1" value={hamperCount} onChange={(event) => setHamperCount(Math.max(1, Number(event.target.value) || 1))}/></label>
            <div className="order-total"><span>Estimated order total</span><strong>{formatINR(orderTotal)}</strong><small>Excludes applicable taxes and shipping.</small></div>
            <button className="button button-primary create-hamper-order" onClick={createOrder}>Add to corporate orders <ArrowRight size={16}/></button>
          </Panel>
          <div className="impact-side-note"><Leaf size={16}/><span><strong>Craft with a story</strong><small>Every piece is made by hand and traceable to its artisan collective.</small></span></div>
        </aside>
      </div>
      <div className="builder-footer-note"><span>Pricing is an estimate based on current product and packaging rates.</span><span><Package size={13}/> Bill of materials updates with each selection</span></div>
    </div>);
}
function SproutIcon() {
    return <span className="sprout-glyph">✳</span>;
}
