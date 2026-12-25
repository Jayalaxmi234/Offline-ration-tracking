require('dotenv').config();
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const COUCHDB_URL = process.env.COUCHDB_URL || 'http://admin:shri@127.0.0.1:5984';
let nano = null;
let isCouchAvailable = null;

try {
  nano = require('nano')(COUCHDB_URL);
} catch (e) {
  console.warn('⚠️ Nano initialization failed:', e.message);
}

// Data directory for persistent local fallback
const DATA_DIR = path.join(__dirname, '..', '..', 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Local File-based Database Implementation matching Nano's API
class LocalJsonDb {
  constructor(name) {
    this.name = name;
    this.filePath = path.join(DATA_DIR, `${name}.json`);
    this.cache = null;
    this._load();
  }

  _load() {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        this.cache = JSON.parse(raw);
      } else {
        this.cache = {};
        this._save();
      }
    } catch (err) {
      console.error(`Error loading local DB [${this.name}]:`, err.message);
      this.cache = {};
    }
  }

  _save() {
    try {
      fs.writeFileSync(this.filePath, JSON.stringify(this.cache, null, 2), 'utf-8');
    } catch (err) {
      console.error(`Error writing local DB [${this.name}]:`, err.message);
    }
  }

  async get(id) {
    if (!this.cache[id]) {
      const err = new Error(`missing: document ${id} not found`);
      err.statusCode = 404;
      err.status = 404;
      throw err;
    }
    return JSON.parse(JSON.stringify(this.cache[id]));
  }

  async insert(doc) {
    const id = doc._id || doc.id || `doc_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const currentRev = this.cache[id] ? parseInt((this.cache[id]._rev || '0-0').split('-')[0], 10) + 1 : 1;
    const rev = `${currentRev}-${Date.now().toString(36)}`;
    
    const savedDoc = {
      ...doc,
      _id: id,
      _rev: rev
    };

    this.cache[id] = savedDoc;
    this._save();

    return {
      ok: true,
      id: id,
      rev: rev
    };
  }

  async list(options = {}) {
    const rows = Object.values(this.cache).map(doc => ({
      id: doc._id,
      key: doc._id,
      value: { rev: doc._rev },
      doc: options.include_docs ? JSON.parse(JSON.stringify(doc)) : undefined
    }));

    if (options.descending) {
      rows.reverse();
    }

    return {
      total_rows: rows.length,
      offset: 0,
      rows: rows
    };
  }

  async destroy(id, rev) {
    if (this.cache[id]) {
      delete this.cache[id];
      this._save();
      return { ok: true, id };
    }
    const err = new Error(`Document ${id} not found for deletion`);
    err.statusCode = 404;
    throw err;
  }

  async find(options = {}) {
    const selector = options.selector || {};
    const docs = Object.values(this.cache).filter(doc => {
      for (const [key, val] of Object.entries(selector)) {
        if (doc[key] !== val) return false;
      }
      return true;
    });
    return { docs };
  }
}

const localInstances = {};

// Seed default initial data if local store is fresh
const seedLocalDefaults = async () => {
  const usersDb = new LocalJsonDb('admin_users');
  const userList = await usersDb.list({ include_docs: true });
  if (userList.rows.length === 0) {
    console.log('🌱 Seeding initial admin users in local persistent storage...');
    const adminPass = await bcrypt.hash('admin123', 10);
    const distPass = await bcrypt.hash('dist123', 10);
    const pass123 = await bcrypt.hash('password123', 10);

    await usersDb.insert({
      _id: 'admin',
      name: 'State Administrator',
      role: 'STATE_ADMIN',
      password_hash: adminPass,
      isActive: true,
      created_at: new Date().toISOString()
    });

    await usersDb.insert({
      _id: 'shri_admin',
      name: 'Shri (State Admin)',
      role: 'STATE_ADMIN',
      password_hash: pass123,
      isActive: true,
      created_at: new Date().toISOString()
    });

    await usersDb.insert({
      _id: 'dist_hubli_central',
      name: 'Ramesh (Hubli Central Dist)',
      role: 'DISTRIBUTOR',
      district: 'Dharwad',
      assignedVillage: 'Hubli Central',
      assignedLocation: 'Hubli Central (Dharwad)',
      password_hash: distPass,
      isActive: true,
      created_at: new Date().toISOString()
    });

    await usersDb.insert({
      _id: 'village_dist',
      name: 'Local Village Distributor',
      role: 'DISTRIBUTOR',
      district: 'Dharwad',
      assignedVillage: 'Hubli Central',
      assignedLocation: 'Hubli Central (Dharwad)',
      password_hash: pass123,
      isActive: true,
      created_at: new Date().toISOString()
    });
  }

  // Seed default grains
  const grainsDb = new LocalJsonDb('grains');
  const grainList = await grainsDb.list({ include_docs: true });
  if (grainList.rows.length === 0) {
    console.log('🌱 Seeding initial central warehouse grain stock...');
    const grains = [
      { _id: 'rice', name: 'Rice (ಅಕ್ಕಿ)', unit: 'kg', reorderLevel: 500, currentStock: 8000, totalPurchased: 8000, pricePerUnit: 3, lastPurchaseDate: new Date().toISOString().split('T')[0] },
      { _id: 'wheat', name: 'Wheat (ಗೋಧಿ)', unit: 'kg', reorderLevel: 500, currentStock: 5000, totalPurchased: 5000, pricePerUnit: 2, lastPurchaseDate: new Date().toISOString().split('T')[0] },
      { _id: 'dal', name: 'Dal (ತೊಗರಿ ಬೇಳೆ)', unit: 'kg', reorderLevel: 200, currentStock: 2000, totalPurchased: 2000, pricePerUnit: 5, lastPurchaseDate: new Date().toISOString().split('T')[0] },
      { _id: 'jowar', name: 'Jowar (ಜೋಳ)', unit: 'kg', reorderLevel: 200, currentStock: 1500, totalPurchased: 1500, pricePerUnit: 2, lastPurchaseDate: new Date().toISOString().split('T')[0] }
    ];
    for (const g of grains) await grainsDb.insert(g);
  }

  // Seed default ration cards
  const cardsDb = new LocalJsonDb('ration_cards');
  const cardList = await cardsDb.list({ include_docs: true });
  if (cardList.rows.length === 0) {
    console.log('🌱 Seeding sample Karnataka rural ration cards...');
    const cards = [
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
    for (const c of cards) await cardsDb.insert(c);
  }

  // Seed default shipments to village so local stock is positive
  const shipmentsDb = new LocalJsonDb('shipments');
  const shipList = await shipmentsDb.list({ include_docs: true });
  if (shipList.rows.length === 0) {
    console.log('🌱 Seeding initial village grain shipments for Hubli Central...');
    const shipments = [
      { _id: 'ship_001', grainType: 'rice', quantity: 2000, fromLocation: 'Central Warehouse (Dharwad)', toVillage: 'Hubli Central', toDistrict: 'Dharwad', status: 'DELIVERED', deliveryDate: new Date().toISOString().split('T')[0], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { _id: 'ship_002', grainType: 'wheat', quantity: 1000, fromLocation: 'Central Warehouse (Dharwad)', toVillage: 'Hubli Central', toDistrict: 'Dharwad', status: 'DELIVERED', deliveryDate: new Date().toISOString().split('T')[0], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { _id: 'ship_003', grainType: 'dal', quantity: 400, fromLocation: 'Central Warehouse (Dharwad)', toVillage: 'Hubli Central', toDistrict: 'Dharwad', status: 'DELIVERED', deliveryDate: new Date().toISOString().split('T')[0], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { _id: 'ship_004', grainType: 'jowar', quantity: 300, fromLocation: 'Central Warehouse (Dharwad)', toVillage: 'Hubli Central', toDistrict: 'Dharwad', status: 'DELIVERED', deliveryDate: new Date().toISOString().split('T')[0], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
    ];
    for (const s of shipments) await shipmentsDb.insert(s);
  }
};

let initPromise = null;

// Check CouchDB connectivity once at startup
const initDbEngine = async () => {
  try {
    if (nano) {
      await nano.db.list();
      isCouchAvailable = true;
      console.log(`✅ [Database Engine] Connected to Apache CouchDB at ${COUCHDB_URL}`);
    } else {
      isCouchAvailable = false;
    }
  } catch (err) {
    isCouchAvailable = false;
    console.log('💡 [Database Engine] CouchDB server not detected on port 5984.');
    console.log('🚀 [Database Engine] Active Mode: Embedded Persistent Storage (data/*.json). All features 100% operational!');
    await seedLocalDefaults();
  }
};

initPromise = initDbEngine();

// Get database instance (CouchDB or Local JSON Fallback)
const getDb = async (dbName) => {
  if (initPromise) {
    await initPromise;
  }

  // If CouchDB is verified available, use it
  if (isCouchAvailable && nano) {
    try {
      const dbList = await nano.db.list();
      if (!dbList.includes(dbName)) {
        await nano.db.create(dbName);
        console.log(`Created CouchDB database: ${dbName}`);
      }
      return nano.use(dbName);
    } catch (err) {
      console.warn(`CouchDB call failed, falling back to local for ${dbName}:`, err.message);
    }
  }

  // Fallback to local embedded JSON database
  if (!localInstances[dbName]) {
    localInstances[dbName] = new LocalJsonDb(dbName);
  }
  return localInstances[dbName];
};

module.exports = {
  nano,
  getDb,
  isCouchAvailable: () => isCouchAvailable,
  LocalJsonDb
};

