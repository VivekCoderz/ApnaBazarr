const mongoose = require('mongoose');

// A product seen at a supplier: photos, sizes, colours and our buying price.
// status: 0 = only seen, 1 = shortlisted, 2 = listed on the website
const sourcingItemSchema = new mongoose.Schema({
  supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  category: { type: String, default: '', maxlength: 60 },
  sizes: { type: String, default: '', maxlength: 200 },
  colors: { type: String, default: '', maxlength: 200 },
  cost: { type: Number, min: 0 },                       // buying price in ₹
  unit: { type: String, default: '', maxlength: 30 },   // piece, pair, dozen…
  moq: { type: String, default: '', maxlength: 60 },    // minimum order
  status: { type: Number, enum: [0, 1, 2], default: 0 },
  photos: { type: [String], default: [] },              // Cloudinary URLs
  notes: { type: String, default: '', maxlength: 1000 },
  addedBy: { type: String, default: '', maxlength: 40 }
}, { timestamps: true });

module.exports = mongoose.model('SourcingItem', sourcingItemSchema);
