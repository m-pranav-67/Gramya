const Cluster = require("../models/Cluster");
const Artisan = require("../models/Artisan");
const Product = require("../models/Product");
const BillOfMaterials = require("../models/BillOfMaterials");
const Inventory = require("../models/Inventory");

const staff = ["SUPER_ADMIN", "CLUSTER_MANAGER"];
const productReaders = ["SUPER_ADMIN", "CLUSTER_MANAGER", "ARTISAN", "QUALITY_INSPECTOR", "PROCUREMENT_MANAGER", "CORPORATE_BUYER"];

module.exports = {
  clusters: {
    model: Cluster,
    roles: ["SUPER_ADMIN", "CLUSTER_MANAGER"],
    createRoles: ["SUPER_ADMIN"],
    updateRoles: ["SUPER_ADMIN"],
    fields: ["name", "region", "address", "manager", "isActive"],
    filters: ["region", "isActive"],
    searchFields: ["name", "region"],
    clusterRecord: true,
  },
  artisans: {
    model: Artisan,
    roles: ["SUPER_ADMIN", "CLUSTER_MANAGER", "ARTISAN", "QUALITY_INSPECTOR"],
    createRoles: staff,
    updateRoles: staff,
    fields: ["user", "cluster", "name", "email", "password", "phone", "age", "gender", "address", "skills", "status", "weeklyCapacity", "joinedAt"],
    filters: ["cluster", "status"],
    searchFields: ["name", "email", "skills"],
    artisanSelf: true,
    clusterScoped: true,
  },
  products: {
    model: Product,
    roles: productReaders,
    createRoles: ["SUPER_ADMIN", "PROCUREMENT_MANAGER"],
    updateRoles: ["SUPER_ADMIN", "PROCUREMENT_MANAGER"],
    fields: ["sku", "name", "category", "description", "unitPrice", "estimatedLaborCost", "isActive"],
    filters: ["category", "isActive"],
    searchFields: ["name", "sku", "category"],
  },
  bom: {
    model: BillOfMaterials,
    roles: productReaders,
    createRoles: ["SUPER_ADMIN", "PROCUREMENT_MANAGER"],
    updateRoles: ["SUPER_ADMIN", "PROCUREMENT_MANAGER"],
    fields: ["product", "version", "items"],
    filters: ["product"],
    searchFields: [],
  },
  inventory: {
    model: Inventory,
    roles: ["SUPER_ADMIN", "CLUSTER_MANAGER", "PROCUREMENT_MANAGER", "QUALITY_INSPECTOR"],
    createRoles: ["SUPER_ADMIN", "CLUSTER_MANAGER", "PROCUREMENT_MANAGER"],
    updateRoles: ["SUPER_ADMIN", "CLUSTER_MANAGER", "PROCUREMENT_MANAGER"],
    fields: ["cluster", "sku", "materialName", "unit", "onHand", "reserved", "reorderLevel", "unitCost", "supplier"],
    filters: ["cluster", "materialName", "sku"],
    searchFields: ["materialName", "sku", "supplier"],
    clusterScoped: true,
  },
};
