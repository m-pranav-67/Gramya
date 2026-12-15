const express = require('express');
const authenticate = require('../../middleware/authenticate');
const { MCP_TOOLS, callMcpTool } = require('./mcpServer');

const router = express.Router();
router.use(authenticate);

router.get('/tools', (req, res) => {
  res.json({ success: true, data: { tools: MCP_TOOLS } });
});

router.post('/rpc', async (req, res, next) => {
  try {
    const { id = null, method, params = {} } = req.body || {};
    if (method === 'tools/list') {
      return res.json({ jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } });
    }
    if (method === 'tools/call') {
      const { name, arguments: args = {} } = params;
      const result = await callMcpTool(name, args, req.user);
      return res.json({ jsonrpc: '2.0', id, result: { content: [{ type: 'json', data: result }] } });
    }
    return res.status(400).json({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found' } });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
