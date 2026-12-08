// One-time listing of the two charging cables (Electronics section). Runs after the
// database connects; a marker document makes sure it only ever inserts once, so a
// cable later edited or deleted in the admin panel is never put back.
const mongoose = require('mongoose');
const Product = require('../models/Product.js');

const MARKER = 'seed-cables-2026-12';
const IMG = 'https://dhagaro.in/products/';

const common = {
  category: 'Electronics',
  gender: 'Electronics',
  costPrice: 45,
  badge: 'New',
  stock: 10,
  rating: 0,
  reviewsCount: 0,
  inStock: true,
  isActive: true,
  sizes: ['1 Metre'],
  tags: ['cable', 'charging cable', 'type-c', 'data cable', 'mobile accessories'],
  weight: 60,
  length: 12,
  width: 10,
  height: 3,
};

const care = "Pull it out by holding the connector, not the wire. Don't bend it sharply near the ends. Keep away from water.";
const footer = 'Checked by us before dispatch. Cash on Delivery available. Damaged or wrong item? Return within 7 days with free pickup.';

const CABLES = [
  {
    ...common,
    name: 'Type-C to Type-C Charging Cable, 1 Metre, White',
    price: 99,
    originalPrice: 199,
    image: `${IMG}cable-typec-typec-white.jpg`,
    images: [`${IMG}cable-typec-typec-white.jpg`, `${IMG}cable-typec-typec-white-shop.jpg`, `${IMG}cables-features.jpg`],
    colors: ['White'],
    description: [
      'Type-C to Type-C cable for charging your phone and transferring data.',
      '- Length: 1 metre (100 cm)',
      '- Connectors: Type-C on both ends',
      '- Use with: a charger that has a Type-C port, and a phone, tablet or earbuds case with a Type-C port',
      '- Colour: White',
      '',
      "What's in the box: 1 cable",
      '',
      footer,
    ].join('\n'),
    trace: { origin: '', material: 'Flexible PVC outer, Type-C connectors on both ends', care },
  },
  {
    ...common,
    name: 'USB-A to Type-C Charging Cable, 1 Metre, Red',
    price: 119,
    originalPrice: 249,
    image: `${IMG}cable-usba-typec-red.jpg`,
    images: [`${IMG}cable-usba-typec-red.jpg`, `${IMG}cable-usba-typec-red-shop.jpg`, `${IMG}cables-features.jpg`],
    colors: ['Red'],
    description: [
      'USB-A to Type-C cable for charging your phone and transferring data.',
      '- Length: 1 metre (100 cm)',
      '- Connectors: USB-A (the regular rectangular plug) on one end, Type-C on the other',
      '- Use with: a regular USB charger, laptop USB port or power bank, and a phone or device with a Type-C port',
      '- Colour: Red',
      '',
      "What's in the box: 1 cable",
      '',
      footer,
    ].join('\n'),
    trace: { origin: '', material: 'Flexible PVC outer, USB-A and Type-C connectors', care },
  },
];

// MRP shown struck through next to the offer price (added after the first listing)
const MRP_MARKER = 'cables-mrp-2026-12';
async function addMrp(migrations) {
  if (await migrations.findOne({ _id: MRP_MARKER })) return;
  for (const cable of CABLES) {
    await Product.updateOne({ name: cable.name, $or: [{ originalPrice: null }, { originalPrice: { $lte: cable.price } }] }, { $set: { originalPrice: cable.originalPrice } });
  }
  await migrations.updateOne({ _id: MRP_MARKER }, { $setOnInsert: { at: new Date() } }, { upsert: true });
  console.log('✅ Cable MRP added');
}

async function seedCables() {
  try {
    const migrations = mongoose.connection.collection('migrations');
    await addMrp(migrations);
    if (await migrations.findOne({ _id: MARKER })) return;
    for (const cable of CABLES) {
      if (!(await Product.exists({ name: cable.name }))) await Product.create(cable);
    }
    // Marker last: if an insert fails, the next start tries again
    await migrations.updateOne({ _id: MARKER }, { $setOnInsert: { at: new Date() } }, { upsert: true });
    console.log('✅ Cable listings added');
  } catch (err) {
    console.warn('⚠️  Cable listing seed failed:', err.message);
  }
}

module.exports = seedCables;
