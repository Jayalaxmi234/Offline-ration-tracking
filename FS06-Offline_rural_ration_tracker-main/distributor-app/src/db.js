import PouchDB from 'pouchdb';
import PouchDBFind from 'pouchdb-find';
import { v4 as uuidv4 } from 'uuid';
import axios from 'axios';

PouchDB.plugin(PouchDBFind);

const BACKEND_URL = 'http://localhost:5000';
const COUCHDB_URL = 'http://127.0.0.1:5984';
const authConfig = { auth: { username: 'admin', password: 'shri' } };

// Generate or retrieve unique Device ID
export const getDeviceId = () => {
  let deviceId = localStorage.getItem('deviceId');
  if (!deviceId) {
    deviceId = `DEV-${uuidv4().split('-')[0].toUpperCase()}-${uuidv4().split('-')[1].toUpperCase()}`;
    localStorage.setItem('deviceId', deviceId);
  }
  return deviceId;
};

export const distributionsDb = new PouchDB('distributions');
export const cardsDb = new PouchDB('ration_cards');
export const complaintsDb = new PouchDB('complaints');
export const settingsDb = new PouchDB('settings');
export const logsDb = new PouchDB('distribution_logs'); // Monthly dedup log
export const shipmentsDb = new PouchDB('shipments'); // Village stock

// Default initial data for instantaneous offline operation
const DEFAULT_SAMPLE_CARDS = [
  {
    _id: 'RC-HUB-001',
    cardNumber: 'RC-HUB-001',
    headName: 'Suresh Patil (ಸುರೇಶ್ ಪಾಟೀಲ್)',
    district: 'Dharwad',
    taluk: 'Hubli Urban',
    village: 'Hubli Central',
    cardType: 'BPL / Antyodaya',
    monthlyEntitlementKg: 35,
    status: 'ACTIVE',
    members: [
      { name: 'Suresh Patil', age: '45', aadhaar: 'XXXX-XXXX-1234', alive: true, relation: 'Head' },
      { name: 'Sunita Patil', age: '40', aadhaar: 'XXXX-XXXX-1235', alive: true, relation: 'Spouse' },
      { name: 'Ravi Patil', age: '15', aadhaar: 'XXXX-XXXX-1236', alive: true, relation: 'Son' }
    ],
    created_at: new Date().toISOString()
  },
  {
    _id: 'RC-HUB-002',
    cardNumber: 'RC-HUB-002',
    headName: 'Kavita Sharma (ಕವಿತಾ ಶರ್ಮಾ)',
    district: 'Dharwad',
    taluk: 'Hubli Urban',
    village: 'Hubli Central',
    cardType: 'BPL',
    monthlyEntitlementKg: 20,
    status: 'ACTIVE',
    members: [
      { name: 'Kavita Sharma', age: '50', aadhaar: 'XXXX-XXXX-2234', alive: true, relation: 'Head' },
      { name: 'Amit Sharma', age: '22', aadhaar: 'XXXX-XXXX-2235', alive: true, relation: 'Son' }
    ],
    created_at: new Date().toISOString()
  },
  {
    _id: 'RC-HUB-003',
    cardNumber: 'RC-HUB-003',
    headName: 'Basavaraj Bommai (ಬಸವರಾಜ್)',
    district: 'Dharwad',
    taluk: 'Hubli Urban',
    village: 'Hubli Central',
    cardType: 'Antyodaya',
    monthlyEntitlementKg: 40,
    status: 'ACTIVE',
    members: [
      { name: 'Basavaraj Bommai', age: '58', aadhaar: 'XXXX-XXXX-3341', alive: true, relation: 'Head' },
      { name: 'Shanta Bommai', age: '52', aadhaar: 'XXXX-XXXX-3342', alive: true, relation: 'Spouse' },
      { name: 'Girish Bommai', age: '26', aadhaar: 'XXXX-XXXX-3343', alive: true, relation: 'Son' },
      { name: 'Pooja Bommai', age: '24', aadhaar: 'XXXX-XXXX-3344', alive: true, relation: 'Daughter' }
    ],
    created_at: new Date().toISOString()
  }
];

const DEFAULT_SAMPLE_SHIPMENTS = [
  { _id: 'ship_001', grainType: 'rice', quantity: 2000, fromLocation: 'Central Warehouse (Dharwad)', toVillage: 'Hubli Central', toDistrict: 'Dharwad', status: 'DELIVERED', deliveryDate: new Date().toISOString().split('T')[0], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  { _id: 'ship_002', grainType: 'wheat', quantity: 1000, fromLocation: 'Central Warehouse (Dharwad)', toVillage: 'Hubli Central', toDistrict: 'Dharwad', status: 'DELIVERED', deliveryDate: new Date().toISOString().split('T')[0], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  { _id: 'ship_003', grainType: 'dal', quantity: 400, fromLocation: 'Central Warehouse (Dharwad)', toVillage: 'Hubli Central', toDistrict: 'Dharwad', status: 'DELIVERED', deliveryDate: new Date().toISOString().split('T')[0], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  { _id: 'ship_004', grainType: 'jowar', quantity: 300, fromLocation: 'Central Warehouse (Dharwad)', toVillage: 'Hubli Central', toDistrict: 'Dharwad', status: 'DELIVERED', deliveryDate: new Date().toISOString().split('T')[0], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
];

const initDb = async () => {
  try {
    await distributionsDb.createIndex({ index: { fields: ['sync_status'] } });
    await distributionsDb.createIndex({ index: { fields: ['rationCardId', 'month', 'year'] } });
    await cardsDb.createIndex({ index: { fields: ['cardNumber', 'status'] } });
    await logsDb.createIndex({ index: { fields: ['rationCardId', 'month', 'year'] } });

    // Seed local cards if empty so distributor is instantly ready offline
    const cardInfo = await cardsDb.info();
    if (cardInfo.doc_count === 0) {
      for (const card of DEFAULT_SAMPLE_CARDS) {
        await cardsDb.put(card);
      }
    }

    // Seed local shipments if empty
    const shipInfo = await shipmentsDb.info();
    if (shipInfo.doc_count === 0) {
      for (const s of DEFAULT_SAMPLE_SHIPMENTS) {
        await shipmentsDb.put(s);
      }
    }

    console.log('✅ PouchDB initialized with offline-ready schemas and sample datasets.');
  } catch (err) {
    console.error('PouchDB init error:', err);
  }
};
initDb();

// Global sync handlers
let syncHandlers = [];

// Pull read-only data in the background continuously
export const startBackgroundPull = () => {
  if (syncHandlers.length > 0) return syncHandlers[0];

  // 1. Try background pull via REST Backend
  const pullFromBackend = async () => {
    try {
      const res = await axios.get(`${BACKEND_URL}/api/sync/master-data`, { timeout: 3000 });
      if (res.data?.success) {
        if (Array.isArray(res.data.rationCards)) {
          for (const card of res.data.rationCards) {
            try {
              const existing = await cardsDb.get(card._id);
              await cardsDb.put({ ...card, _rev: existing._rev });
            } catch {
              delete card._rev;
              await cardsDb.put(card);
            }
          }
        }
        if (Array.isArray(res.data.shipments)) {
          for (const ship of res.data.shipments) {
            try {
              const existing = await shipmentsDb.get(ship._id);
              await shipmentsDb.put({ ...ship, _rev: existing._rev });
            } catch {
              delete ship._rev;
              await shipmentsDb.put(ship);
            }
          }
        }
      }
    } catch {
      // Backend unavailable; silently continue offline
    }
  };

  pullFromBackend();
  const pollInterval = setInterval(pullFromBackend, 45000);

  // 2. Try CouchDB Live Replicate if configured
  try {
    const remoteShipments = new PouchDB(`${COUCHDB_URL}/shipments`, authConfig);
    const remoteCards = new PouchDB(`${COUCHDB_URL}/ration_cards`, authConfig);

    const h1 = PouchDB.replicate(remoteShipments, shipmentsDb, { live: true, retry: true }).on('error', () => {});
    const h2 = PouchDB.replicate(remoteCards, cardsDb, { live: true, retry: true }).on('error', () => {});
    syncHandlers.push(h1, h2);
  } catch {
    // CouchDB unavailable
  }

  return {
    cancel: () => {
      clearInterval(pollInterval);
      syncHandlers.forEach(h => h.cancel && h.cancel());
      syncHandlers = [];
    }
  };
};

// Push local modifications manually when the user clicks Sync
export const pushManualSync = async (onStatusChange) => {
  if (onStatusChange) onStatusChange('syncing');

  let syncedTotal = 0;
  let syncError = null;

  try {
    // 1. Fetch pending distributions
    const pendingDist = await getPendingDistributions();

    if (pendingDist.length > 0) {
      try {
        const res = await axios.post(`${BACKEND_URL}/api/sync`, {
          deviceId: getDeviceId(),
          transactions: pendingDist
        }, { timeout: 8000 });

        if (res.data?.success) {
          for (const dist of pendingDist) {
            try {
              const localDoc = await distributionsDb.get(dist._id);
              localDoc.sync_status = 'SYNCED';
              await distributionsDb.put(localDoc);
              syncedTotal++;
            } catch (err) {
              console.error('Update sync_status error:', err);
            }
          }
        }
      } catch (err) {
        console.warn('REST sync failed, attempting CouchDB direct replication...', err.message);
        syncError = err;
      }
    }

    // 2. Try pushing complaints to backend
    try {
      const allComplaints = await complaintsDb.allDocs({ include_docs: true });
      for (const row of allComplaints.rows) {
        if (row.doc.sync_status === 'PENDING') {
          const success = await syncComplaint(row.doc);
          if (success) {
            const local = await complaintsDb.get(row.doc._id);
            local.sync_status = 'SYNCED';
            await complaintsDb.put(local);
          }
        }
      }
    } catch {}

    // 3. Optional CouchDB replication if live
    try {
      const remoteDistributions = new PouchDB(`${COUCHDB_URL}/distributions`, authConfig);
      const remoteComplaints = new PouchDB(`${COUCHDB_URL}/complaints`, authConfig);
      await PouchDB.replicate(complaintsDb, remoteComplaints);
      await PouchDB.replicate(distributionsDb, remoteDistributions);
    } catch {}

    // 4. Refresh master data
    try {
      const res = await axios.get(`${BACKEND_URL}/api/sync/master-data`, { timeout: 4000 });
      if (res.data?.success && Array.isArray(res.data.rationCards)) {
        for (const card of res.data.rationCards) {
          try {
            const existing = await cardsDb.get(card._id);
            await cardsDb.put({ ...card, _rev: existing._rev });
          } catch {
            delete card._rev;
            await cardsDb.put(card);
          }
        }
      }
    } catch {}

    if (onStatusChange) onStatusChange('complete');
    return { success: true, count: syncedTotal };
  } catch (err) {
    console.error('Manual sync error:', err);
    if (onStatusChange) onStatusChange('error', err);
    return { success: false, error: err.message };
  }
};

// Save distribution offline with dedup check
export const saveDistributionOffline = async (distributionData) => {
  const deviceId = getDeviceId();
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();

  // Check local monthly dedup
  const dupCheck = await logsDb.find({
    selector: { rationCardId: distributionData.rationCardId, month, year }
  });
  if (dupCheck.docs.length > 0) {
    throw new Error('ALREADY_DISTRIBUTED: This ration card has already been served this month.');
  }

  const transactionId = `${deviceId}_${now.getTime()}_${distributionData.rationCardId}`;
  const transaction = {
    _id: transactionId,
    ...distributionData,
    deviceId,
    transactionId,
    month, year,
    sync_status: 'PENDING',
    createdAt: now.toISOString()
  };

  await distributionsDb.put(transaction);

  // Record in local monthly log
  await logsDb.put({
    _id: `log_${distributionData.rationCardId}_${month}_${year}`,
    rationCardId: distributionData.rationCardId,
    month, year,
    transactionId,
    distributedAt: now.toISOString()
  });

  return transaction;
};

// Save a multi-grain basket
export const saveBasketOffline = async (baseData, basket) => {
  const deviceId = getDeviceId();
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();

  // Check local monthly dedup
  const dupCheck = await logsDb.find({
    selector: { rationCardId: baseData.rationCardId, month, year }
  });
  if (dupCheck.docs.length > 0) {
    throw new Error('ALREADY_DISTRIBUTED: This ration card has already been served this month.');
  }

  const batchId = `${deviceId}_${now.getTime()}_${baseData.rationCardId}`;
  
  const docs = basket.map((item, idx) => ({
    _id: `${batchId}_${idx}`,
    ...baseData,
    grainType: item.grainType,
    grainName: item.name || item.grainType,
    quantity: item.quantity,
    deviceId,
    transactionId: batchId,
    month, year,
    sync_status: 'PENDING',
    createdAt: now.toISOString()
  }));

  for (const doc of docs) {
    await distributionsDb.put(doc);
  }

  await logsDb.put({
    _id: `log_${baseData.rationCardId}_${month}_${year}`,
    rationCardId: baseData.rationCardId,
    month, year,
    transactionId: batchId,
    distributedAt: now.toISOString()
  });

  return { transactionId: batchId, docs, basket, baseData, timestamp: now.toISOString() };
};

export const getPendingDistributions = async () => {
  const all = await distributionsDb.allDocs({ include_docs: true });
  return all.rows
    .map(r => r.doc)
    .filter(d => !d._id.startsWith('_design') && d.sync_status === 'PENDING');
};

export const getAllDistributions = async () => {
  const result = await distributionsDb.allDocs({ include_docs: true, descending: true });
  return result.rows.filter(r => !r.id.startsWith('_design')).map(r => r.doc);
};

export const checkAlreadyDistributed = async (rationCardId) => {
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const dupCheck = await logsDb.find({ selector: { rationCardId, month, year } });
  return dupCheck.docs.length > 0;
};

export const searchRationCards = async (query) => {
  const result = await cardsDb.allDocs({ include_docs: true });
  const docs = result.rows.filter(r => !r.id.startsWith('_design')).map(r => r.doc);
  if (!query) return docs;
  const q = query.toLowerCase();
  return docs.filter(c =>
    c._id?.toLowerCase().includes(q) ||
    c.cardNumber?.toLowerCase().includes(q) ||
    c.headName?.toLowerCase().includes(q) ||
    c.members?.some(m => m.aadhaar?.toLowerCase().includes(q) || m.name?.toLowerCase().includes(q))
  );
};

// Sync complaints to server
export const syncComplaint = async (complaint) => {
  try {
    const res = await axios.post(`${BACKEND_URL}/api/complaints`, complaint, { timeout: 4000 });
    return res.data?.success || false;
  } catch {
    return false;
  }
};

export const getLocalStock = async (village, grainType) => {
  const [shipments, distributions] = await Promise.all([
    shipmentsDb.allDocs({ include_docs: true }),
    distributionsDb.allDocs({ include_docs: true })
  ]);
  
  const v = village?.toLowerCase() || '';
  const g = grainType?.toLowerCase() || '';

  // Sum all DELIVERED shipments for this village and grain type
  const totalShipped = shipments.rows
    .map(r => r.doc)
    .filter(d => d.status === 'DELIVERED' && (!v || d.toVillage?.toLowerCase() === v) && d.grainType?.toLowerCase() === g)
    .reduce((sum, d) => sum + (Number(d.quantity) || 0), 0);

  // Sum all DISTRIBUTED logs for this village and grain type
  const totalDistributed = distributions.rows
    .map(r => r.doc)
    .filter(d => (!v || d.village?.toLowerCase() === v) && d.grainType?.toLowerCase() === g)
    .reduce((sum, d) => sum + (Number(d.quantity) || 0), 0);

  return Math.max(0, totalShipped - totalDistributed);
};
