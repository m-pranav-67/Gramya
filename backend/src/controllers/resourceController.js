const crypto = require("crypto");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");
const Cluster = require("../models/Cluster");
const Product = require("../models/Product");
const User = require("../models/User");

function assertRole(req, roles) {
  if (!roles.includes(req.user.role)) throw new AppError("You do not have permission to perform this action.", 403);
}

function getScope(req, definition) {
  if (req.user.role === "CLUSTER_MANAGER") {
    if (!req.user.cluster) throw new AppError("Your account is not assigned to a cluster.", 403);
    if (definition.clusterRecord) return { _id: req.user.cluster };
    if (definition.clusterScoped) return { cluster: req.user.cluster };
    return {};
  }
  if (req.user.role === "ARTISAN" && definition.artisanSelf) {
    return { user: req.user._id };
  }
  return {};
}

function allowedFields(body, fields) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new AppError("A JSON object is required.", 400);
  }
  const keys = Object.keys(body);
  const invalid = keys.filter((key) => !fields.includes(key));
  if (invalid.length) throw new AppError(`Unsupported field: ${invalid[0]}.`, 400);
  return Object.fromEntries(keys.map((key) => [key, body[key]]));
}

async function validateReferences(definition, values) {
  const modelName = definition.model.modelName;
  if (values.cluster && ["Artisan", "Inventory"].includes(modelName)
      && !(await Cluster.exists({ _id: values.cluster }))) {
    throw new AppError("Cluster not found.", 404);
  }
  if (modelName === "Artisan" && values.user) {
    const user = await User.findById(values.user).select("role");
    if (!user || user.role !== "ARTISAN") {
      throw new AppError("A user with the ARTISAN role is required.", 400);
    }
  }
  if (modelName === "BillOfMaterials" && values.product
      && !(await Product.exists({ _id: values.product }))) {
    throw new AppError("Product not found.", 404);
  }
}

function createResourceController(definition) {
  const list = asyncHandler(async (req, res) => {
    assertRole(req, definition.roles);
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const query = getScope(req, definition);

    for (const field of definition.filters) {
      if (req.query[field] !== undefined && query[field] === undefined) query[field] = req.query[field];
    }
    if (req.query.search && definition.searchFields.length) {
      const escaped = String(req.query.search).slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      query.$or = definition.searchFields.map((field) => ({ [field]: new RegExp(escaped, "i") }));
    }

    const [items, total] = await Promise.all([
      definition.model.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      definition.model.countDocuments(query),
    ]);
    res.json({
      success: true,
      message: "Records retrieved successfully.",
      data: { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } },
    });
  });

  const getById = asyncHandler(async (req, res) => {
    assertRole(req, definition.roles);
    const item = await definition.model.findOne({ ...getScope(req, definition), _id: req.params.id });
    if (!item) throw new AppError("Record not found.", 404);
    res.json({ success: true, message: "Record retrieved successfully.", data: { item } });
  });

  const create = asyncHandler(async (req, res) => {
    assertRole(req, definition.createRoles);
    const values = allowedFields(req.body, definition.fields);
    if (req.user.role === "CLUSTER_MANAGER") {
      if (!req.user.cluster) throw new AppError("Your account is not assigned to a cluster.", 403);
      values.cluster = req.user.cluster;
    }
    await validateReferences(definition, values);
    if (definition.model.modelName === "Artisan" && values.email && !values.user) {
      const normalizedEmail = String(values.email).trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        throw new AppError("Please provide a valid email address.", 400);
      }
      if (await User.exists({ email: normalizedEmail })) {
        throw new AppError("An account with this email already exists.", 409);
      }
      if (typeof values.password !== "string" || values.password.length < 8) {
        throw new AppError("Password must contain at least 8 characters.", 400);
      }
      const provisionedUser = await User.create({
        name: values.name,
        email: normalizedEmail,
        password: values.password,
        role: "ARTISAN",
        cluster: values.cluster,
      });
      values.email = normalizedEmail;
      values.user = provisionedUser._id;
    }
    delete values.password;
    const item = await definition.model.create(values);
    res.status(201).json({ success: true, message: "Record created successfully.", data: { item } });
  });

  const update = asyncHandler(async (req, res) => {
    assertRole(req, definition.updateRoles);
    const mutableFields = req.user.role === "SUPER_ADMIN"
      ? definition.fields
      : definition.fields.filter((field) => field !== "cluster");
    const values = allowedFields(req.body, mutableFields);
    await validateReferences(definition, values);
    const item = await definition.model.findOneAndUpdate(
      { _id: req.params.id, ...getScope(req, definition) },
      { $set: values },
      { new: true, runValidators: true },
    );
    if (!item) throw new AppError("Record not found.", 404);
    res.json({ success: true, message: "Record updated successfully.", data: { item } });
  });

  return { create, getById, list, update };
}

module.exports = createResourceController;
