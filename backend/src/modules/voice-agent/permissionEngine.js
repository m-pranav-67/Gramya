const Artisan = require('../../models/Artisan');
const AppError = require('../../utils/AppError');

const SUPPORTED_ROLES = new Set([
  'SUPER_ADMIN',
  'CLUSTER_MANAGER',
  'ARTISAN',
  'QUALITY_INSPECTOR',
  'PROCUREMENT_MANAGER',
  'CORPORATE_BUYER',
]);

async function resolveActorContext(user, deps = {}) {
  if (!user || !user._id || !SUPPORTED_ROLES.has(user.role)) {
    throw new AppError('Unauthorized or unsupported role.', 403);
  }
  let artisan = null;
  if (user.role === 'ARTISAN') {
    const ArtisanModel = deps.Artisan || Artisan;
    artisan = deps.artisanDoc || (await ArtisanModel.findOne({ user: user._id }).lean());
    if (!artisan) {
      throw new AppError('No artisan profile linked to your account.', 403);
    }
  }
  if (user.role === 'CLUSTER_MANAGER' && !user.cluster) {
    throw new AppError('Cluster manager account is not assigned to a cluster.', 403);
  }
  return {
    userId: String(user._id),
    role: user.role,
    clusterId: user.cluster ? String(user.cluster) : null,
    artisanId: artisan ? String(artisan._id) : null,
    artisanClusterId: artisan?.cluster ? String(artisan.cluster) : null,
  };
}

function assertToolRole(tool, actor) {
  if (!tool || !Array.isArray(tool.allowedRoles) || !tool.allowedRoles.includes(actor.role)) {
    throw new AppError(`Role ${actor.role} is not permitted to execute ${tool?.name || 'this tool'}.`, 403);
  }
}

module.exports = { SUPPORTED_ROLES, resolveActorContext, assertToolRole };
