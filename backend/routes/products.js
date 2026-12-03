const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const Product = require('../models/Product');
const Review = require('../models/Review');
const Order = require('../models/Order');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const auth = require('../middlewares/auth');
const { shippingPreview } = require('../utils/shipping');

// 500s never carry internal error text (DB/stack details) to the browser. Mongoose
// validation/cast errors are about the submitted form, so those stay readable (400).
function sendError(res, err) {
  if (err && (err.name === 'ValidationError' || err.name === 'CastError')) {
    return res.status(400).json({ success: false, message: err.message });
  }
  console.error('Products route error:', err);
  return res.status(500).json({ success: false, message: 'Something went wrong. Please try again.' });
}

// Products hidden by the admin have isActive: false. Products saved before the
// field existed have no value and count as active.
const ACTIVE_FILTER = { isActive: { $ne: false } };

// Average of real reviews, or null when there are none (never show a fake 5 stars)
// Only verified-buyer reviews count: anyone can post an unverified one
const averageRating = (all) => {
  const reviews = all.filter(r => r.verified);
  return reviews.length > 0
    ? Number((reviews.reduce((sum, r) => sum + (r.rating || 5), 0) / reviews.length).toFixed(1))
    : null;
};

// True when the request carries a valid admin token. Used so the admin panel can
// still see (and un-hide) hidden products; never blocks the public request.
async function isAdminRequest(req) {
  try {
    const token = req.headers.authorization?.split(' ')[1] || req.cookies?.token;
    if (!token) return false;
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.admin) return true;
    const user = await User.findById(decoded.id).select('role');
    return user?.role === 'admin';
  } catch {
    return false;
  }
}

// Product fields a seller/admin may write. Anything else in the body (seller, _id,
// rating, reviewsCount, timestamps) is ignored so a seller cannot reassign a product
// to another shop or fake its rating.
const WRITABLE_FIELDS = ['name', 'category', 'gender', 'price', 'originalPrice', 'costPrice', 'discount', 'badge', 'stock',
  'image', 'description', 'tags', 'isCustomizable', 'customizationType', 'customizationPrompt', 'sizes', 'colors', 'colorImages', 'images',
  'inStock', 'isActive', 'weight', 'length', 'width', 'height', 'trace'];

// "Where this mat comes from" fields (QR page /trace/:id), as short plain text / numbers
function cleanTrace(raw) {
  if (!raw || typeof raw !== 'object') return undefined;
  const text = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
  const num = (v, max) => { const x = Number(v); return Number.isFinite(x) && x >= 0 ? Math.min(x, max) : 0; };
  return {
    maker: text(raw.maker, 120),
    origin: text(raw.origin, 120) || 'Panipat, Haryana',
    material: text(raw.material, 200),
    recycledPercent: Math.round(num(raw.recycledPercent, 100)),
    savedKg: Math.round(num(raw.savedKg, 20) * 100) / 100,
    care: text(raw.care, 500)
  };
}
const traceOut = (p) => cleanTrace(p.trace && p.trace.toObject ? p.trace.toObject() : (p.trace || {}));

function pickWritable(body = {}) {
  const out = {};
  WRITABLE_FIELDS.forEach(f => { if (body[f] !== undefined) out[f] = body[f]; });
  if (out.trace !== undefined) out.trace = cleanTrace(out.trace);
  if (out.trace === undefined) delete out.trace;
  return out;
}

// Returns an error message for an invalid price, otherwise null
function priceError(update, requirePrice) {
  if (update.price === undefined) return requirePrice ? 'Please enter a selling price.' : null;
  const price = Number(update.price);
  if (!(price > 0)) return 'Selling price must be more than ₹0.';
  return null;
}

// The public product list is the busiest request on the site (every visit loads it), so the
// built response is kept in memory for a short time and rebuilt after any product change.
// Sales and rating counts may lag by up to CACHE_MS; prices and stock refresh on every edit.
const CACHE_MS = 60 * 1000;
let listCache = { at: 0, body: null };
const clearListCache = () => { listCache = { at: 0, body: null }; };
router.use((req, res, next) => { if (req.method !== 'GET') clearListCache(); next(); });

// GET /products - fetch all products from MongoDB
router.get('/', async (req, res) => {
  try {
    // ?includeHidden=1 is honoured for admins only (admin panel needs hidden products to un-hide them)
    const showHidden = req.query.includeHidden === '1' && await isAdminRequest(req);
    if (!showHidden && listCache.body && Date.now() - listCache.at < CACHE_MS) {
      return res.json(listCache.body);
    }
    let products = await Product.find(showHidden ? {} : ACTIVE_FILTER).populate('seller', 'name email sellerProfile').sort({ createdAt: -1 }).lean();
    
    // Filter out products from rejected/suspended sellers
    const approvedProducts = products.filter(p => {
      if (!p.seller) return true; // General store products
      // Only products of sellers the admin approved are shown (pending/rejected/suspended are hidden)
      return (p.seller.sellerProfile?.status || 'approved') === 'approved';
    });

    // Only the fields the counts need (loading every full review and order made this
    // request slower with every new order)
    const [allReviews, sales] = await Promise.all([
      Review.find({}, 'productId verified rating').lean(),
      Order.aggregate([
        { $unwind: '$items' },
        { $group: { _id: '$items.productId', qty: { $sum: { $ifNull: ['$items.quantity', 1] } } } }
      ])
    ]);
    const salesMap = Object.fromEntries(sales.map(s => [String(s._id), s.qty]));

    // Format response to ensure ID maps correctly for frontend
    // Public response: never include costPrice/margin, only the derived delivery hint
    const formatted = approvedProducts.map(p => {
      const prodReviews = allReviews.filter(r => String(r.productId) === String(p._id));
      const reviewsCount = prodReviews.filter(r => r.verified).length;
      const rating = averageRating(prodReviews);

      return {
        id: p._id,
        name: p.name,
        category: p.category,
        gender: p.gender,
        price: p.price,
        originalPrice: p.originalPrice,
        discount: p.discount,
        badge: p.badge,
        stock: p.stock,
        rating,
        reviewsCount,
        salesCount: salesMap[String(p._id)] || 0,
        image: p.image,
        description: p.description,
        tags: p.tags,
        sizes: p.sizes,
        colors: p.colors,
        colorImages: p.colorImages || [],
        images: p.images && p.images.length > 0 ? p.images : [p.image],
        inStock: p.inStock,
        isActive: p.isActive !== false,
        isCustomizable: p.isCustomizable,
        customizationType: p.customizationType,
        customizationPrompt: p.customizationPrompt,
      trace: traceOut(p),
        shipping: shippingPreview(p),
        seller: p.seller ? {
          id: p.seller._id,
          name: p.seller.name,
          shopName: p.seller.sellerProfile?.shopName || p.seller.name,
          shopDescription: p.seller.sellerProfile?.shopDescription || '',
          shopAddress: p.seller.sellerProfile?.shopAddress || '',
          phone: p.seller.sellerProfile?.phone || '',
          isOpen: p.seller.sellerProfile?.isOpen ?? true,
          shopBanner: p.seller.sellerProfile?.shopBanner || '',
          status: p.seller.sellerProfile?.status || 'approved'
        } : null
      };
    });

    const body = { success: true, count: formatted.length, data: formatted };
    if (!showHidden) listCache = { at: Date.now(), body };
    res.json(body);
  } catch (err) {
    sendError(res, err);
  }
});

// GET /products/seller/my-products - fetch products belonging to authenticated seller
router.get('/seller/my-products', auth, async (req, res) => {
  try {
    if (req.user.role !== 'seller' && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Forbidden. Only sellers and admins can access.' });
    }
    
    // Admins see all, sellers see their own
    const query = req.user.role === 'admin' ? {} : { seller: req.user._id };
    const products = await Product.find(query).sort({ createdAt: -1 });
    
    const formatted = products.map(p => ({
      id: p._id,
      name: p.name,
      category: p.category,
      gender: p.gender,
      price: p.price,
      originalPrice: p.originalPrice,
      costPrice: p.costPrice,
      discount: p.discount,
      badge: p.badge,
      stock: p.stock,
      rating: p.rating,
      reviewsCount: p.reviewsCount,
      image: p.image,
      description: p.description,
      tags: p.tags,
      sizes: p.sizes,
      colors: p.colors,
      colorImages: p.colorImages || [],
      images: p.images && p.images.length > 0 ? p.images : [p.image],
      inStock: p.inStock,
      isActive: p.isActive !== false,
      isCustomizable: p.isCustomizable,
      customizationType: p.customizationType,
      customizationPrompt: p.customizationPrompt,
      trace: traceOut(p)
    }));
    
    res.json({ success: true, count: formatted.length, data: formatted });
  } catch (err) {
    sendError(res, err);
  }
});

// GET /products/:id - fetch single product from MongoDB
router.get('/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    const product = await Product.findById(req.params.id).populate('seller', 'name email sellerProfile');
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    if (product.isActive === false && !(await isAdminRequest(req))) {
      return res.status(404).json({ success: false, message: 'This product is not available right now.' });
    }
    const prodReviews = await Review.find({ productId: String(product._id) });
    const reviewsCount = prodReviews.filter(r => r.verified).length;
    const rating = averageRating(prodReviews);

    const allItemOrders = await Order.find({ "items.productId": String(product._id) });
    let salesCount = 0;
    allItemOrders.forEach(order => {
      if (order.items) {
        order.items.forEach(item => {
          if (String(item.productId) === String(product._id)) {
            salesCount += (item.quantity || 1);
          }
        });
      }
    });

    // Public response: never include costPrice/margin, only the derived delivery hint
    const formatted = {
      id: product._id,
      name: product.name,
      category: product.category,
      gender: product.gender,
      price: product.price,
      originalPrice: product.originalPrice,
      discount: product.discount,
      badge: product.badge,
      stock: product.stock,
      rating,
      reviewsCount,
      salesCount,
      image: product.image,
      description: product.description,
      tags: product.tags,
      sizes: product.sizes,
      colors: product.colors,
      colorImages: product.colorImages || [],
      images: product.images && product.images.length > 0 ? product.images : [product.image],
      inStock: product.inStock,
      isActive: product.isActive !== false,
      isCustomizable: product.isCustomizable,
      customizationType: product.customizationType,
      customizationPrompt: product.customizationPrompt,
      trace: traceOut(product),
      shipping: shippingPreview(product),
      seller: product.seller ? {
        id: product.seller._id,
        name: product.seller.name,
        shopName: product.seller.sellerProfile?.shopName || product.seller.name,
        shopDescription: product.seller.sellerProfile?.shopDescription || '',
        shopAddress: product.seller.sellerProfile?.shopAddress || '',
        phone: product.seller.sellerProfile?.phone || ''
      } : null
    };
    res.json({ success: true, data: formatted });
  } catch (err) {
    sendError(res, err);
  }
});

// POST /products - add new product to MongoDB
router.post('/', auth, async (req, res) => {
  try {
    if (req.user.role !== 'admin' && (req.user.role !== 'seller' || (req.user.sellerProfile?.status || 'approved') !== 'approved')) {
      return res.status(403).json({ success: false, message: 'Forbidden. Only approved sellers and admins can add products.' });
    }
    const { name, category, gender, price, originalPrice, costPrice, discount, badge, stock, image, description, tags, isCustomizable, customizationType, customizationPrompt, sizes, colors, colorImages, images, isActive } = req.body;
    const badPrice = priceError({ price }, true);
    if (badPrice) {
      return res.status(400).json({ success: false, message: badPrice });
    }
    const newProduct = await Product.create({
      name, category, gender, price, originalPrice, costPrice, discount, badge, stock, image, description, tags, inStock: true,
      isActive: isActive !== false,
      isCustomizable, customizationType, customizationPrompt, sizes, colors, colorImages, images,
      trace: cleanTrace(req.body.trace),
      seller: req.user.role === 'seller' ? req.user._id : undefined
    });
    const formatted = {
      id: newProduct._id,
      name: newProduct.name,
      category: newProduct.category,
      gender: newProduct.gender,
      price: newProduct.price,
      originalPrice: newProduct.originalPrice,
      costPrice: newProduct.costPrice,
      discount: newProduct.discount,
      badge: newProduct.badge,
      stock: newProduct.stock,
      rating: newProduct.rating,
      reviewsCount: newProduct.reviewsCount,
      image: newProduct.image,
      description: newProduct.description,
      tags: newProduct.tags,
      sizes: newProduct.sizes,
      colors: newProduct.colors,
      colorImages: newProduct.colorImages || [],
      images: newProduct.images && newProduct.images.length > 0 ? newProduct.images : [newProduct.image],
      inStock: newProduct.inStock,
      isActive: newProduct.isActive !== false,
      isCustomizable: newProduct.isCustomizable,
      customizationType: newProduct.customizationType,
      customizationPrompt: newProduct.customizationPrompt,
      trace: traceOut(newProduct),
      shipping: shippingPreview(newProduct)
    };
    res.status(201).json({ success: true, data: formatted });
  } catch (err) {
    sendError(res, err);
  }
});

// PUT /products/:id - toggle stock status or update details
router.put('/:id', auth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    // Check permission: only admin or product owner (an approved seller)
    if (req.user.role !== 'admin' && (req.user.sellerProfile?.status || 'approved') !== 'approved') {
      return res.status(403).json({ success: false, message: 'Your seller account is not approved.' });
    }
    if (req.user.role !== 'admin' && String(product.seller) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Forbidden. You do not own this product.' });
    }

    const update = pickWritable(req.body);
    const badPrice = priceError(update, false);
    if (badPrice) {
      return res.status(400).json({ success: false, message: badPrice });
    }
    const updated = await Product.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
    const formatted = {
      id: updated._id,
      name: updated.name,
      category: updated.category,
      gender: updated.gender,
      price: updated.price,
      originalPrice: updated.originalPrice,
      costPrice: updated.costPrice,
      discount: updated.discount,
      badge: updated.badge,
      stock: updated.stock,
      rating: updated.rating,
      reviewsCount: updated.reviewsCount,
      image: updated.image,
      description: updated.description,
      tags: updated.tags,
      sizes: updated.sizes,
      colors: updated.colors,
      colorImages: updated.colorImages || [],
      images: updated.images && updated.images.length > 0 ? updated.images : [updated.image],
      inStock: updated.inStock,
      isActive: updated.isActive !== false,
      isCustomizable: updated.isCustomizable,
      customizationType: updated.customizationType,
      customizationPrompt: updated.customizationPrompt,
      trace: traceOut(updated),
      shipping: shippingPreview(updated)
    };
    res.json({ success: true, data: formatted });
  } catch (err) {
    sendError(res, err);
  }
});

// DELETE /products/:id - delete product from MongoDB
router.delete('/:id', auth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }
    // Check permission: only admin or product owner (an approved seller)
    if (req.user.role !== 'admin' && (req.user.sellerProfile?.status || 'approved') !== 'approved') {
      return res.status(403).json({ success: false, message: 'Your seller account is not approved.' });
    }
    if (req.user.role !== 'admin' && String(product.seller) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Forbidden. You do not own this product.' });
    }

    await Product.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Product successfully deleted from MongoDB' });
  } catch (err) {
    sendError(res, err);
  }
});

module.exports = router;
