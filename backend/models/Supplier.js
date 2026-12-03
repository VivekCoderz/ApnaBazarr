const mongoose = require('mongoose');

// A shop or factory we buy from (admin "Sourcing" screen). Location is the GPS point
// captured on the phone while standing at the shop, so we can navigate back to it.
const supplierSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  area: { type: String, default: '', maxlength: 120 },       // market / road, e.g. "Insar Bazar"
  contact: { type: String, default: '', maxlength: 80 },     // owner or salesperson
  phone: { type: String, default: '', maxlength: 30 },
  mapUrl: { type: String, default: '', maxlength: 500 },     // optional pasted Google Maps link
  location: {
    lat: { type: Number, min: -90, max: 90 },
    lng: { type: Number, min: -180, max: 180 },
    accuracy: { type: Number, min: 0 },                       // metres, as the phone reported
    at: { type: Date }
  },
  notes: { type: String, default: '', maxlength: 1000 },
  addedBy: { type: String, default: '', maxlength: 40 }
}, { timestamps: true });

module.exports = mongoose.model('Supplier', supplierSchema);
