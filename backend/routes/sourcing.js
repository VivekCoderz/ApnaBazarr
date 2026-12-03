// Admin "Sourcing" screen: the shops we buy from (with GPS location) and the products
// seen there. Admin only: buying prices and supplier details are never public.
//   GET    /sourcing                     all suppliers and items
//   POST   /sourcing/suppliers           create      PUT/DELETE /sourcing/suppliers/:id
//   POST   /sourcing/items               create      PUT/DELETE /sourcing/items/:id
const router = require('express').Router();
const mongoose = require('mongoose');
const Supplier = require('../models/Supplier');
const SourcingItem = require('../models/SourcingItem');
const auth = require('../middlewares/auth');

const adminOnly = (req, res, next) => {
  if (req.user?.role !== 'admin') return res.status(403).json({ success: false, message: 'Forbidden. Admins only.' });
  next();
};
router.use(auth, adminOnly);

const str = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const num = (v, min, max) => {
  if (v === '' || v === null || v === undefined) return undefined;
  const x = Number(v);
  return Number.isFinite(x) && x >= min && x <= max ? x : undefined;
};
const httpsUrl = (v) => {
  const s = str(v, 500);
  return /^https:\/\/[^\s"'<>]+$/i.test(s) ? s : '';
};
// Only our own Cloudinary uploads are kept as photos
const photoUrl = (v) => {
  const s = str(v, 500);
  return /^https:\/\/res\.cloudinary\.com\/[^\s"'<>]+$/i.test(s) ? s : '';
};
const badId = (id) => !mongoose.isValidObjectId(id);

function supplierFields(b = {}) {
  const out = {
    name: str(b.name, 120), area: str(b.area, 120), contact: str(b.contact, 80),
    phone: str(b.phone, 30), mapUrl: httpsUrl(b.mapUrl), notes: str(b.notes, 1000), addedBy: str(b.addedBy, 40)
  };
  const loc = b.location || {};
  const lat = num(loc.lat, -90, 90), lng = num(loc.lng, -180, 180);
  out.location = lat !== undefined && lng !== undefined
    ? { lat, lng, accuracy: num(loc.accuracy, 0, 100000), at: loc.at ? new Date(loc.at) : new Date() }
    : undefined;
  return out;
}

function itemFields(b = {}) {
  return {
    name: str(b.name, 120), category: str(b.category, 60), sizes: str(b.sizes, 200), colors: str(b.colors, 200),
    cost: num(b.cost, 0, 10000000), unit: str(b.unit, 30), moq: str(b.moq, 60),
    status: [0, 1, 2].includes(Number(b.status)) ? Number(b.status) : 0,
    photos: (Array.isArray(b.photos) ? b.photos : []).map(photoUrl).filter(Boolean).slice(0, 8),
    notes: str(b.notes, 1000), addedBy: str(b.addedBy, 40)
  };
}

const fail = (res, err, what) => {
  console.error(`Sourcing ${what} error:`, err.message);
  res.status(500).json({ success: false, message: `Could not ${what}. Please try again.` });
};

router.get('/', async (req, res) => {
  try {
    const [suppliers, items] = await Promise.all([
      Supplier.find().sort({ updatedAt: -1 }).limit(1000).lean(),
      SourcingItem.find().sort({ createdAt: -1 }).limit(5000).lean()
    ]);
    res.json({ success: true, suppliers, items });
  } catch (err) { fail(res, err, 'load sourcing'); }
});

router.post('/suppliers', async (req, res) => {
  try {
    const f = supplierFields(req.body);
    if (!f.name) return res.status(400).json({ success: false, message: 'Shop name is required.' });
    const doc = await Supplier.create(f);
    res.status(201).json({ success: true, supplier: doc });
  } catch (err) { fail(res, err, 'save the shop'); }
});

router.put('/suppliers/:id', async (req, res) => {
  try {
    if (badId(req.params.id)) return res.status(404).json({ success: false, message: 'Shop not found.' });
    const f = supplierFields(req.body);
    if (!f.name) return res.status(400).json({ success: false, message: 'Shop name is required.' });
    const update = { $set: { ...f } };
    if (!f.location) { delete update.$set.location; if (req.body.location === null) update.$unset = { location: 1 }; }
    const doc = await Supplier.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
    if (!doc) return res.status(404).json({ success: false, message: 'Shop not found.' });
    res.json({ success: true, supplier: doc });
  } catch (err) { fail(res, err, 'update the shop'); }
});

router.delete('/suppliers/:id', async (req, res) => {
  try {
    if (badId(req.params.id)) return res.status(404).json({ success: false, message: 'Shop not found.' });
    const doc = await Supplier.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Shop not found.' });
    const r = await SourcingItem.deleteMany({ supplier: doc._id });
    res.json({ success: true, deletedItems: r.deletedCount });
  } catch (err) { fail(res, err, 'delete the shop'); }
});

router.post('/items', async (req, res) => {
  try {
    if (badId(req.body?.supplier) || !(await Supplier.exists({ _id: req.body.supplier }))) {
      return res.status(400).json({ success: false, message: 'Choose a shop first.' });
    }
    const f = itemFields(req.body);
    if (!f.name) return res.status(400).json({ success: false, message: 'Product name is required.' });
    const doc = await SourcingItem.create({ ...f, supplier: req.body.supplier });
    await Supplier.updateOne({ _id: req.body.supplier }, { $currentDate: { updatedAt: true } });
    res.status(201).json({ success: true, item: doc });
  } catch (err) { fail(res, err, 'save the product'); }
});

router.put('/items/:id', async (req, res) => {
  try {
    if (badId(req.params.id)) return res.status(404).json({ success: false, message: 'Product not found.' });
    const f = itemFields(req.body);
    if (!f.name) return res.status(400).json({ success: false, message: 'Product name is required.' });
    const update = { $set: f };
    if (f.cost === undefined) { delete update.$set.cost; update.$unset = { cost: 1 }; }
    const doc = await SourcingItem.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
    if (!doc) return res.status(404).json({ success: false, message: 'Product not found.' });
    res.json({ success: true, item: doc });
  } catch (err) { fail(res, err, 'update the product'); }
});

router.delete('/items/:id', async (req, res) => {
  try {
    if (badId(req.params.id)) return res.status(404).json({ success: false, message: 'Product not found.' });
    const doc = await SourcingItem.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Product not found.' });
    res.json({ success: true });
  } catch (err) { fail(res, err, 'delete the product'); }
});

module.exports = router;
