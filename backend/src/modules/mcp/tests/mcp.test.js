const { MCP_TOOLS, callMcpTool } = require('../mcpServer');

describe('Server-Side MCP Tool Registry & Authorization', () => {
  test('exposes 6 read-only MCP tools', () => {
    expect(MCP_TOOLS.map((t) => t.name)).toEqual([
      'get_order_details',
      'get_order_feasibility',
      'get_cluster_capacity',
      'get_artisan_capabilities',
      'get_inventory_for_order',
      'get_batch_quality_status',
    ]);
  });

  test('blocks CORPORATE_BUYER from querying another buyer order', async () => {
    const fakeOrder = { _id: 'o1', orderNumber: 'ORD-5000', buyer: 'buyer-A', status: 'PLANNING', quantity: 10 };
    const deps = { CorporateOrder: { findOne: () => ({ lean: async () => fakeOrder }) } };
    await expect(
      callMcpTool('get_order_details', { orderNumber: 'ORD-5000' }, { _id: 'buyer-B', role: 'CORPORATE_BUYER' }, deps)
    ).rejects.toThrow('You do not have permission to access this order.');
  });

  test('blocks CLUSTER_MANAGER from querying another cluster', async () => {
    await expect(
      callMcpTool('get_cluster_capacity', { clusterId: 'cluster-2' }, { _id: 'mgr-1', role: 'CLUSTER_MANAGER', cluster: 'cluster-1' })
    ).rejects.toThrow('You do not have permission to access another cluster.');
  });

  test('rejects invalid or missing orderNumber', async () => {
    await expect(
      callMcpTool('get_order_details', { orderNumber: '' }, { _id: 'admin-1', role: 'SUPER_ADMIN' })
    ).rejects.toThrow('orderNumber is required.');
  });

  test('returns minimal order details without sensitive fields', async () => {
    const fakeOrder = {
      _id: 'o1',
      orderNumber: 'ORD-5000',
      buyer: 'buyer-A',
      status: 'PLANNING',
      quantity: 10,
      cluster: 'cluster-1',
    };
    const deps = { CorporateOrder: { findOne: () => ({ lean: async () => fakeOrder }) } };
    const res = await callMcpTool('get_order_details', { orderNumber: 'ORD-5000' }, { _id: 'buyer-A', role: 'CORPORATE_BUYER' }, deps);
    expect(res).toEqual({
      orderNumber: 'ORD-5000',
      status: 'PLANNING',
      quantity: 10,
      dueDate: null,
      cluster: 'cluster-1',
      orderValue: null,
    });
  });
});
