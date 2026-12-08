require('dotenv').config();
const { connectDB, disconnectDB } = require('../config/db');
const Product = require('../models/Product');
const Material = require('../models/Material');
const Inventory = require('../models/Inventory');
const BOM = require('../models/BOM');
const Artisan = require('../models/Artisan');
const Cluster = require('../models/Cluster');
const CorporateOrder = require('../models/CorporateOrder');

const sampleProduct = {
  productId: 'PROD-HAMPER-001',
  name: 'Sustainable Artisan Gift Hamper',
  category: 'Eco-Friendly Handicrafts',
  unitSellingPrice: 1200,
  labourCostPerUnit: 220,
  packagingCostPerUnit: 35,
  otherExpensesPerUnit: 45,
  requiredSkills: ['coconut-craft', 'weaving'],
  unitsPerArtisanPerDay: 5,
  isTestRecord: true,
};

const sampleMaterials = [
  {
    materialId: 'MAT-COCONUT-SHELL',
    name: 'Coconut Shell',
    unit: 'piece',
    unitCost: 45,
    leadTimeDays: 4,
    reorderLevel: 200,
    isTestRecord: true,
  },
  {
    materialId: 'MAT-PACKAGING-BOX',
    name: 'Recycled Packaging Box',
    unit: 'piece',
    unitCost: 60,
    leadTimeDays: 3,
    reorderLevel: 150,
    isTestRecord: true,
  },
  {
    materialId: 'MAT-FIBRE-DECOR',
    name: 'Natural Fibre Decoration',
    unit: 'kg',
    unitCost: 180,
    leadTimeDays: 6,
    reorderLevel: 50,
    isTestRecord: true,
  },
];

const sampleInventory = [
  {
    materialId: 'MAT-COCONUT-SHELL',
    availableQuantity: 1200,
    reservedQuantity: 0,
    warehouseLocation: 'Madurai Hub',
    isTestRecord: true,
  },
  {
    materialId: 'MAT-PACKAGING-BOX',
    availableQuantity: 900,
    reservedQuantity: 0,
    warehouseLocation: 'Madurai Hub',
    isTestRecord: true,
  },
  {
    materialId: 'MAT-FIBRE-DECOR',
    availableQuantity: 400,
    reservedQuantity: 0,
    warehouseLocation: 'Madurai Hub',
    isTestRecord: true,
  },
];

const sampleBOM = {
  productId: 'PROD-HAMPER-001',
  items: [
    {
      materialId: 'MAT-COCONUT-SHELL',
      materialName: 'Coconut Shell',
      quantityPerUnit: 1,
      wastagePercentage: 5,
      isPackaging: false,
    },
    {
      materialId: 'MAT-PACKAGING-BOX',
      materialName: 'Recycled Packaging Box',
      quantityPerUnit: 1,
      wastagePercentage: 5,
      isPackaging: true,
    },
    {
      materialId: 'MAT-FIBRE-DECOR',
      materialName: 'Natural Fibre Decoration',
      quantityPerUnit: 0.5,
      wastagePercentage: 5,
      isPackaging: false,
    },
  ],
  isTestRecord: true,
};

const sampleClusters = [
  {
    clusterId: 'CLUST-TN-01',
    name: 'Madurai Women Artisan Collective',
    region: 'Tamil Nadu',
    maxDailyCapacityUnits: 120,
    activeArtisanCount: 20,
    isTestRecord: true,
  },
];

const sampleArtisans = Array.from({ length: 20 }, (_, i) => ({
  artisanId: `ART-${String(i + 1).padStart(3, '0')}`,
  name: `Artisan ${i + 1}`,
  clusterId: 'CLUST-TN-01',
  skills: ['coconut-craft', 'weaving'],
  dailyCapacityUnits: 5,
  dailyWage: 500,
  isActive: true,
  isTestRecord: true,
}));

const sampleCorporateOrder = {
  orderId: 'ORD-CORP-1000',
  clientName: 'GreenEarth Corporate Gifting',
  productId: 'PROD-HAMPER-001',
  quantity: 1000,
  deliveryDeadlineDays: 15,
  sellingPricePerUnit: 1200,
  status: 'PENDING',
  isTestRecord: true,
};

async function seedSampleData() {
  await connectDB();

  await Product.findOneAndUpdate(
    { productId: sampleProduct.productId },
    sampleProduct,
    { upsert: true, new: true }
  );

  for (const mat of sampleMaterials) {
    await Material.findOneAndUpdate({ materialId: mat.materialId }, mat, {
      upsert: true,
      new: true,
    });
  }

  for (const inv of sampleInventory) {
    await Inventory.findOneAndUpdate({ materialId: inv.materialId }, inv, {
      upsert: true,
      new: true,
    });
  }

  await BOM.findOneAndUpdate({ productId: sampleBOM.productId }, sampleBOM, {
    upsert: true,
    new: true,
  });

  for (const cluster of sampleClusters) {
    await Cluster.findOneAndUpdate({ clusterId: cluster.clusterId }, cluster, {
      upsert: true,
      new: true,
    });
  }

  for (const artisan of sampleArtisans) {
    await Artisan.findOneAndUpdate({ artisanId: artisan.artisanId }, artisan, {
      upsert: true,
      new: true,
    });
  }

  await CorporateOrder.findOneAndUpdate(
    { orderId: sampleCorporateOrder.orderId },
    sampleCorporateOrder,
    { upsert: true, new: true }
  );

  console.log('Sample demonstration data seeded successfully (isTestRecord: true).');
  await disconnectDB();
}

if (require.main === module) {
  seedSampleData().catch((err) => {
    console.error('Seed failed:', err.message);
    process.exit(1);
  });
}

module.exports = {
  sampleProduct,
  sampleMaterials,
  sampleInventory,
  sampleBOM,
  sampleClusters,
  sampleArtisans,
  sampleCorporateOrder,
  seedSampleData,
};
