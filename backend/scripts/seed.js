const { getConfig } = require("../src/config/env");
const connectDatabase = require("../src/config/db");
const User = require("../src/models/User");
const Cluster = require("../src/models/Cluster");
const Artisan = require("../src/models/Artisan");
const Product = require("../src/models/Product");
const BillOfMaterials = require("../src/models/BillOfMaterials");
const Inventory = require("../src/models/Inventory");
const CorporateOrder = require("../src/models/CorporateOrder");
const ProductionTask = require("../src/models/ProductionTask");
const { calculateOrderTotals } = require("../src/services/businessCalculations");

async function getOrCreateUser({ email, ...fields }) {
  let user = await User.findOne({ email });
  if (!user) user = await User.create({ email, ...fields });
  return user;
}

async function seed() {
  const config = getConfig();
  const seedPassword = process.env.SEED_PASSWORD;
  if (typeof seedPassword !== "string" || seedPassword.length < 12) {
    throw new Error("Set SEED_PASSWORD to a local-only value of at least 12 characters.");
  }
  await connectDatabase(config.mongoUri);

  const cluster = await Cluster.findOneAndUpdate(
    { name: "Vaigai Craft Cluster" },
    { $setOnInsert: { region: "Madurai, Tamil Nadu", address: "Madurai, Tamil Nadu" } },
    { upsert: true, new: true, runValidators: true },
  );
  const admin = await getOrCreateUser({
    email: "seed-admin@example.test",
    name: "Demo Platform Admin",
    password: seedPassword,
    role: "SUPER_ADMIN",
  });
  const manager = await getOrCreateUser({
    email: "seed-manager@example.test",
    name: "Demo Cluster Manager",
    password: seedPassword,
    role: "CLUSTER_MANAGER",
    cluster: cluster._id,
  });
  const buyer = await getOrCreateUser({
    email: "seed-buyer@example.test",
    name: "Demo Corporate Buyer",
    password: seedPassword,
    role: "CORPORATE_BUYER",
  });
  await Cluster.updateOne({ _id: cluster._id }, { $set: { manager: manager._id } });

  const artisanNames = [
    "Meenakshi Raman",
    "Selvi Muthu",
    "Revathi Kannan",
    "Lakshmi Devi",
    "Jayanthi Murugan",
  ];
  const artisans = [];
  for (let index = 0; index < artisanNames.length; index += 1) {
    artisans.push(await Artisan.findOneAndUpdate(
      { cluster: cluster._id, name: artisanNames[index] },
      {
        $setOnInsert: {
          skills: index % 2 === 0 ? ["Coconut craft"] : ["Banana fibre"],
          status: "ACTIVE",
          weeklyCapacity: 30,
        },
      },
      { upsert: true, new: true, runValidators: true },
    ));
  }

  const productInputs = [
    {
      sku: "GRA-SHELL-DIYA",
      name: "Coconut shell diya set",
      category: "Coconut craft",
      unitPrice: 420,
      estimatedLaborCost: 80,
      materials: [
        { materialName: "Coconut shell blanks", quantityPerUnit: 2, unit: "pieces", unitCost: 18 },
        { materialName: "Cotton wicks", quantityPerUnit: 2, unit: "pieces", unitCost: 2 },
      ],
    },
    {
      sku: "GRA-FIBRE-BASKET",
      name: "Banana fibre desk basket",
      category: "Banana fibre",
      unitPrice: 680,
      estimatedLaborCost: 140,
      materials: [
        { materialName: "Banana fibre cord", quantityPerUnit: 0.25, unit: "kg", unitCost: 240 },
        { materialName: "Bamboo support slats", quantityPerUnit: 4, unit: "pieces", unitCost: 14 },
      ],
    },
    {
      sku: "GRA-PALM-TRAY",
      name: "Palm-leaf serving tray",
      category: "Palm weaving",
      unitPrice: 540,
      estimatedLaborCost: 110,
      materials: [
        { materialName: "Palm leaf weaving strips", quantityPerUnit: 3, unit: "bundles", unitCost: 95 },
      ],
    },
  ];

  const products = [];
  for (const input of productInputs) {
    const { materials, ...productFields } = input;
    const product = await Product.findOneAndUpdate(
      { sku: productFields.sku },
      { $setOnInsert: productFields },
      { upsert: true, new: true, runValidators: true },
    );
    await BillOfMaterials.findOneAndUpdate(
      { product: product._id },
      { $setOnInsert: { version: 1, items: materials } },
      { upsert: true, new: true, runValidators: true },
    );
    products.push(product);
    for (const material of materials) {
      await Inventory.findOneAndUpdate(
        { cluster: cluster._id, materialName: material.materialName },
        {
          $setOnInsert: {
            unit: material.unit,
            onHand: 250,
            reserved: 0,
            reorderLevel: 40,
            unitCost: material.unitCost,
            supplier: "Synthetic Demo Supplier",
          },
        },
        { upsert: true, new: true, runValidators: true },
      );
    }
  }

  let order = await CorporateOrder.findOne({ orderNumber: "GR-DEMO-001" });
  if (!order) {
    const lineItems = [
      { product: products[0]._id, quantity: 30, unitPrice: products[0].unitPrice },
      { product: products[1]._id, quantity: 25, unitPrice: products[1].unitPrice },
    ];
    const linesForEstimate = [
      { ...lineItems[0], estimatedUnitCost: 116 },
      { ...lineItems[1], estimatedUnitCost: 256 },
    ];
    order = await CorporateOrder.create({
      orderNumber: "GR-DEMO-001",
      buyer: buyer._id,
      buyerName: "Riverloom Gifts",
      lineItems,
      cluster: cluster._id,
      dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      status: "PLANNING",
      ...calculateOrderTotals(linesForEstimate),
      costEstimateComplete: true,
      allocatedQuantities: [
        { product: products[0]._id, quantity: 30 },
        { product: products[1]._id, quantity: 25 },
      ],
      allocationApprovedBy: admin._id,
      allocationApprovedAt: new Date(),
      createdBy: buyer._id,
    });
  }

  const taskSpecs = [
    { product: products[0], artisan: artisans[0], quantity: 15, pieceRate: 42 },
    { product: products[0], artisan: artisans[1], quantity: 15, pieceRate: 42 },
    { product: products[1], artisan: artisans[2], quantity: 25, pieceRate: 68 },
  ];
  for (const spec of taskSpecs) {
    const exists = await ProductionTask.exists({
      order: order._id,
      product: spec.product._id,
      artisan: spec.artisan._id,
    });
    if (!exists) {
      await ProductionTask.create({
        order: order._id,
        product: spec.product._id,
        artisan: spec.artisan._id,
        cluster: cluster._id,
        quantity: spec.quantity,
        pieceRate: spec.pieceRate,
        dueDate: order.dueDate,
        status: "ACTIVE",
        approvedBy: admin._id,
        approvedAt: new Date(),
        createdBy: manager._id,
      });
    }
  }
  console.log("Synthetic GRAMYA seed data is ready.");
}

seed()
  .catch(() => {
    console.error("Seed failed. Check local configuration, MongoDB access, and demo data constraints.");
    process.exitCode = 1;
  })
  .finally(async () => {
    const mongoose = require("mongoose");
    if (mongoose.connection.readyState) await mongoose.disconnect();
  });
