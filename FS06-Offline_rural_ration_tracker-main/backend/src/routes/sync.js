const express = require('express');
const router = express.Router();
const { getDb } = require('../config/db');

// Sync endpoint for offline PouchDB transactions
router.post('/', async (req, res) => {
  const { deviceId, transactions } = req.body;

  if (!transactions || !Array.isArray(transactions)) {
    return res.status(400).json({ success: false, message: 'Invalid transactions format' });
  }

  const results = {
    synced: 0,
    failed: 0,
    errors: []
  };

  try {
    const distDb = await getDb('distributions');
    for (const tx of transactions) {
      try {
        const docId = tx._id || tx.transactionId || `tx_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
        
        let existing = null;
        try {
          existing = await distDb.get(docId);
        } catch (e) {
          // Document does not exist yet, which is expected
        }

        const record = {
          ...tx,
          _id: docId,
          deviceId: deviceId || tx.deviceId || 'DEV-OFFLINE',
          sync_status: 'SYNCED',
          syncedAt: new Date().toISOString()
        };

        if (existing) {
          record._rev = existing._rev;
        }

        await distDb.insert(record);
        results.synced++;
      } catch (err) {
        results.failed++;
        results.errors.push({ id: tx._id, error: err.message });
      }
    }

    res.json({ success: true, ...results });
  } catch (err) {
    console.error('Sync error:', err);
    res.status(500).json({ success: false, message: 'Server error during synchronization' });
  }
});

// Endpoint to fetch master data for offline caching
router.get('/master-data', async (req, res) => {
  try {
    const cardsDb = await getDb('ration_cards');
    const grainsDb = await getDb('grains');
    const shipmentsDb = await getDb('shipments');

    const cardRows = await cardsDb.list({ include_docs: true });
    const grainRows = await grainsDb.list({ include_docs: true });
    const shipRows = await shipmentsDb.list({ include_docs: true });

    res.json({
      success: true,
      rationCards: cardRows.rows.filter(r => !r.id.startsWith('_design')).map(r => r.doc),
      grains: grainRows.rows.filter(r => !r.id.startsWith('_design')).map(r => r.doc),
      shipments: shipRows.rows.filter(r => !r.id.startsWith('_design')).map(r => r.doc)
    });
  } catch (err) {
    console.error('Master data error:', err);
    res.status(500).json({ success: false, message: 'Error fetching master data' });
  }
});

module.exports = router;
