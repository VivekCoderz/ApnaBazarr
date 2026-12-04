const User = require('../models/User');
const Order = require('../models/Order');
const Setting = require('../models/Setting');
const Visit = require('../models/Visit');
const Product = require('../models/Product');
const mongoose = require('mongoose');

async function getCommissionPercent() {
  const setting = await Setting.findOne({ key: 'reseller_commission_percent' });
  return setting ? Number(setting.value) : 10;
}

function makeCode(name) {
  const base = (name || 'AB').replace(/[^a-zA-Z]/g, '').slice(0, 5).toUpperCase() || 'AB';
  return base + Math.floor(1000 + Math.random() * 9000);
}

// Works out the reseller commission for an order. Returns {} when the code is invalid
// or the buyer is the reseller themself, so the order is saved without a reseller.
const last10 = (v) => String(v || '').replace(/\D/g, '').slice(-10);

module.exports.resolveResellerForOrder = async (resellerCode, buyerEmail, items, buyerPhone = '') => {
  if (!resellerCode) return {};
  const reseller = await User.findOne({ 'resellerProfile.code': String(resellerCode).toUpperCase() });
  // No commission on the reseller's own orders (same account email, or same phone as their profile)
  const ownPhone = last10(reseller && reseller.resellerProfile && reseller.resellerProfile.phone);
  if (!reseller || reseller.email === buyerEmail || (ownPhone.length === 10 && ownPhone === last10(buyerPhone))) return {};

  const percent = await getCommissionPercent();
  const itemsTotal = items.reduce((acc, item) => acc + item.price * item.quantity, 0);
  return {
    resellerCode: reseller.resellerProfile.code,
    resellerId: reseller._id,
    resellerCommission: Math.round((itemsTotal * percent) / 100),
    resellerPayoutStatus: 'pending'
  };
};

module.exports.publicCommission = async (req, res) => {
  try {
    res.json({ success: true, percent: await getCommissionPercent() });
  } catch {
    res.json({ success: true, percent: 10 });
  }
};

module.exports.join = async (req, res) => {
  try {
    if (req.user.role === 'admin') {
      return res.status(400).json({ success: false, message: 'Admin cannot join as reseller.' });
    }
    const { upiId, phone } = req.body;
    if (!upiId || !phone) {
      return res.status(400).json({ success: false, message: 'Please enter both your UPI ID and phone number.' });
    }

    const user = await User.findById(req.user._id);
    if (!user.resellerProfile?.code) {
      let code = makeCode(user.name);
      while (await User.exists({ 'resellerProfile.code': code })) code = makeCode(user.name);
      user.resellerProfile = { code, joinedAt: new Date() };
    }
    user.resellerProfile.upiId = upiId;
    user.resellerProfile.phone = phone;
    await user.save();

    const safeUser = user.toObject();
    delete safeUser.password;
    res.json({ success: true, user: safeUser });
  } catch (error) {
    console.error('Reseller join error:', error);
    res.status(500).json({ success: false, message: 'Server error joining reseller program.' });
  }
};

module.exports.getMyDashboard = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('resellerProfile');
    if (!user?.resellerProfile?.code) {
      return res.status(404).json({ success: false, message: 'Not a reseller yet.' });
    }

    const orders = await Order.find({ resellerId: req.user._id }).sort({ createdAt: -1 });
    // Commission is earned only on delivered orders (a refused COD parcel earns nothing)
    const live = orders.filter(o => o.orderStatus === 'Delivered');
    const earned = live.reduce((acc, o) => acc + o.resellerCommission, 0);
    const paid = live.filter(o => o.resellerPayoutStatus === 'paid').reduce((acc, o) => acc + o.resellerCommission, 0);

    res.json({
      success: true,
      profile: user.resellerProfile,
      commissionPercent: await getCommissionPercent(),
      stats: { orders: live.length, earned, paid, pending: earned - paid },
      // Only share what the reseller needs, not the customer's full address
      orders: orders.map(o => ({
        orderId: o.orderId,
        createdAt: o.createdAt,
        customerName: o.shippingAddress?.fullName,
        city: o.shippingAddress?.city,
        items: o.items.map(i => ({ name: i.name, quantity: i.quantity })),
        totalAmount: o.totalAmount,
        orderStatus: o.orderStatus,
        commission: o.resellerCommission,
        payoutStatus: o.resellerPayoutStatus
      }))
    });
  } catch (error) {
    console.error('Reseller dashboard error:', error);
    res.status(500).json({ success: false, message: 'Server error loading reseller dashboard.' });
  }
};

module.exports.adminListResellers = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Forbidden.' });
    }
    const resellers = await User.find({ 'resellerProfile.code': { $exists: true } })
      .select('name email resellerProfile createdAt')
      .sort({ 'resellerProfile.joinedAt': -1 });
    const orders = await Order.find({ resellerId: { $exists: true } }).sort({ createdAt: -1 });

    // What each reseller's ?ref= link brought in (anonymous visitor events, last 180 days):
    // people, product views per product, add-to-carts, checkouts and the last click.
    const codes = resellers.map(r => r.resellerProfile?.code).filter(Boolean);
    const rows = codes.length ? await Visit.aggregate([
      { $match: { ref: { $in: codes } } },
      { $group: { _id: { ref: '$ref', type: '$type', productId: '$productId' }, n: { $sum: 1 }, vids: { $addToSet: '$vid' }, last: { $max: '$at' } } }
    ]) : [];
    const productIds = [...new Set(rows.map(x => x._id.productId).filter(id => mongoose.isValidObjectId(id)))];
    const names = productIds.length ? await Product.find({ _id: { $in: productIds } }).select('name').lean() : [];
    const nameOf = Object.fromEntries(names.map(p => [String(p._id), p.name]));
    // Browsers that tapped Share are the reseller themself: their own clicks are not counted
    const sharers = {};
    rows.filter(x => x._id.type === 'share').forEach(x => { (sharers[x._id.ref] || (sharers[x._id.ref] = new Set())); x.vids.forEach(v => sharers[x._id.ref].add(v)); });
    const linkStats = {};
    for (const x of rows) {
      const s = linkStats[x._id.ref] || (linkStats[x._id.ref] = { people: new Set(), productViews: {}, addToCart: 0, checkouts: 0, shares: 0, lastClick: null });
      if (x._id.type === 'share') { s.shares += x.n; continue; }
      const own = sharers[x._id.ref] || new Set();
      const outsiders = x.vids.filter(v => !own.has(v));
      if (!outsiders.length) continue;
      outsiders.forEach(v => s.people.add(v));
      if (!s.lastClick || x.last > s.lastClick) s.lastClick = x.last;
      if (x._id.type === 'product' && x._id.productId) {
        const name = nameOf[x._id.productId] || 'Removed product';
        s.productViews[name] = (s.productViews[name] || 0) + x.n;
      }
      if (x._id.type === 'add_to_cart') s.addToCart += x.n;
      if (x._id.type === 'checkout') s.checkouts += x.n;
    }

    const result = resellers.map(r => {
      const referred = orders.filter(o => String(o.resellerId) === String(r._id));
      const own = referred.filter(o => o.orderStatus === 'Delivered');
      const ls = linkStats[r.resellerProfile?.code];
      const earned = own.reduce((acc, o) => acc + o.resellerCommission, 0);
      const paid = own.filter(o => o.resellerPayoutStatus === 'paid').reduce((acc, o) => acc + o.resellerCommission, 0);
      return {
        id: r._id,
        name: r.name,
        email: r.email,
        ...r.resellerProfile.toObject(),
        accountCreatedAt: r.createdAt,
        orders: own.map(o => ({
          orderId: o.orderId,
          createdAt: o.createdAt,
          totalAmount: o.totalAmount,
          orderStatus: o.orderStatus,
          commission: o.resellerCommission,
          payoutStatus: o.resellerPayoutStatus
        })),
        // Orders placed with the code that are not delivered yet (no payout until delivered)
        openOrders: referred.filter(o => o.orderStatus !== 'Delivered').map(o => ({
          orderId: o.orderId, createdAt: o.createdAt, totalAmount: o.totalAmount, orderStatus: o.orderStatus, commission: o.resellerCommission
        })),
        link: {
          people: ls ? ls.people.size : 0,
          lastClick: ls ? ls.lastClick : null,
          addToCart: ls ? ls.addToCart : 0,
          checkouts: ls ? ls.checkouts : 0,
          shares: ls ? ls.shares : 0,
          products: ls ? Object.entries(ls.productViews).sort((a, b) => b[1] - a[1]).map(([name, views]) => ({ name, views })) : []
        },
        stats: { orders: own.length, referred: referred.length, earned, paid, pending: earned - paid }
      };
    });

    res.json({ success: true, commissionPercent: await getCommissionPercent(), resellers: result });
  } catch (error) {
    console.error('Admin reseller list error:', error);
    res.status(500).json({ success: false, message: 'Server error loading resellers.' });
  }
};

module.exports.adminMarkPaid = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Forbidden.' });
    }
    const order = await Order.findOneAndUpdate(
      { orderId: req.params.orderId, resellerId: { $exists: true }, orderStatus: 'Delivered' },
      { resellerPayoutStatus: 'paid' },
      { returnDocument: 'after' }
    );
    if (!order) {
      return res.status(404).json({ success: false, message: 'Reseller order not found, or not delivered yet.' });
    }
    res.json({ success: true });
  } catch (error) {
    console.error('Mark reseller paid error:', error);
    res.status(500).json({ success: false, message: 'Server error updating payout.' });
  }
};

module.exports.adminSetCommission = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Forbidden.' });
    }
    const percent = Number(req.body.percent);
    if (!(percent >= 0 && percent <= 50)) {
      return res.status(400).json({ success: false, message: 'Commission must be between 0 and 50%.' });
    }
    await Setting.findOneAndUpdate(
      { key: 'reseller_commission_percent' },
      { value: String(percent) },
      { upsert: true }
    );
    res.json({ success: true, commissionPercent: percent });
  } catch (error) {
    console.error('Set reseller commission error:', error);
    res.status(500).json({ success: false, message: 'Server error updating commission.' });
  }
};
