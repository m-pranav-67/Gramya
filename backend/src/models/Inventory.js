const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  cluster: { type: mongoose.Schema.Types.ObjectId, ref: "Cluster", index: true },
  sku: { type: String, trim: true, uppercase: true },
  materialId: { type: String, unique: true, sparse: true, trim: true },
  materialName: { type: String, trim: true, maxlength: 120 },
  unit: { type: String, trim: true, maxlength: 30 },
  onHand: { type: Number, min: 0, default: 0 },
  reserved: { type: Number, min: 0, default: 0 },
  availableQuantity: { type: Number, default: 0, min: 0 },
  reservedQuantity: { type: Number, default: 0, min: 0 },
  warehouseLocation: { type: String, default: "Main Hub" },
  reorderLevel: { type: Number, min: 0, default: 0 },
  unitCost: { type: Number, min: 0, default: 0 },
  supplier: { type: String, trim: true, maxlength: 120 },
  isTestRecord: { type: Boolean, default: false },
}, { timestamps: true });

schema.index({ cluster: 1, materialName: 1 }, { unique: true, sparse: true });
schema.pre("validate", function validateAvailableStock() {
  if (this.reserved > this.onHand) {
    this.invalidate("reserved", "Reserved quantity cannot exceed on-hand stock.");
  }
});
schema.pre("findOneAndUpdate", async function validateStockUpdate() {
  const update = this.getUpdate() || {};
  const values = { ...update, ...(update.$set || {}) };
  const session = this.getOptions().session;
  const current = await this.model.findOne(this.getQuery()).select("onHand reserved").session(session || null).lean();
  if (!current) return;
  const onHand = (values.onHand === undefined ? current.onHand : values.onHand)
    + ((update.$inc && update.$inc.onHand) || 0);
  const reserved = (values.reserved === undefined ? current.reserved : values.reserved)
    + ((update.$inc && update.$inc.reserved) || 0);
  if (reserved > onHand) {
    const error = new mongoose.Error.ValidationError();
    error.addError("reserved", new mongoose.Error.ValidatorError({
      path: "reserved",
      message: "Reserved quantity cannot exceed on-hand stock.",
    }));
    throw error;
  }
});

module.exports = mongoose.models.Inventory || mongoose.model("Inventory", schema);
