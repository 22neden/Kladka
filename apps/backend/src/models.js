const mongoose = require('mongoose');
const { randomUUID } = require('node:crypto');
const { Schema } = mongoose;
const id = () => ({ type: String, default: randomUUID });
const schema = fields => new Schema({ _id: id(), ...fields }, { versionKey: false, strict: 'throw' });
const profile = new Schema({ name: String, city: { type: String, default: '' }, bio: { type: String, default: '' }, role: { type: String, default: 'customer' }, avatar_url: { type: String, default: '' }, specialties: { type: [String], default: [] }, experience_years: { type: Number, default: 0 }, availability: { type: String, default: 'available' }, provider_type: { type: String, enum: ['master','team'] }, team_size: Number }, { _id: false, strict: 'throw' });
// Похідні поля: їх рахує src/search-index.js, руками не змінювати.
const stats = new Schema({ rating: { type: Number, default: 0 }, reviews: { type: Number, default: 0 }, jobs: { type: Number, default: 0 } }, { _id: false, strict: 'throw' });
const owner = new Schema({ active: Boolean, type: String, busy: Boolean, years: Number, rating: Number, reviews: Number, rank: Number }, { _id: false, strict: 'throw' });
const user = schema({ email: { type: String, required: true, unique: true }, passwordHash: { type: String, default: '' }, verified: { type: Boolean, default: false }, profile, mediaBytes: { type: Number, default: 0 }, phone: { type: String, default: '' }, newsletter_opt_in: { type: Boolean, default: false }, email_notifications: { type: Boolean, default: true }, trusted_at: Date, provider: String, providerId: String, deleting: { type: Boolean, default: false }, created_at: { type: Date, default: Date.now }, banned_at: Date, ban_reason: String, stats: { type: stats, default: () => ({}) }, terms: { type: [String], default: undefined }, indexed: Number });
user.index({ terms: 1 });
user.index({ 'profile.role': 1, 'profile.specialties': 1 });
user.index({ provider: 1, providerId: 1 }, { unique: true, partialFilterExpression: { providerId: { $type: 'string' } } });
const listing = schema({ owner_id: { type: String, required: true, index: true }, kind: String, title: String, description: String, category: String, city: String, price: Number, unit: String, images: [String], team_name: String, work_items: { type: [String], default: [] }, urgency: { type: String, enum: ['urgent','week','month'] }, needed_by: String, status: { type: String, default: 'active' }, moderation_status: { type: String, default: 'pending' }, moderation_note: String, moderated_at: Date, created_at: { type: Date, default: Date.now }, terms: { type: [String], default: undefined }, place_keys: { type: [String], default: undefined }, priced: Boolean, owner, indexed: Number });
listing.index({ moderation_status: 1, status: 1, created_at: -1 });
listing.index({ kind: 1, status: 1, moderation_status: 1, category: 1, created_at: -1 });
listing.index({ kind: 1, place_keys: 1, created_at: -1 });
listing.index({ kind: 1, terms: 1 });
const conversation = schema({ participant_a: String, participant_b: String, listing_id: String, created_at: { type: Date, default: Date.now }, updated_at: { type: Date, default: Date.now } });
conversation.index({ participant_a: 1, participant_b: 1, listing_id: 1 }, { unique: true });
const message = schema({ conversation_id: { type: String, index: true }, sender_id: String, body: String, image_path: String, client_id: String, created_at: { type: Date, default: Date.now } });
message.index({ sender_id: 1, client_id: 1 }, { unique: true });
message.index({ conversation_id: 1, created_at: -1 });
const session = schema({ user_id: { type: String, index: true }, hash: { type: String, unique: true }, kind: String, expires: Date }); session.index({ expires: 1 }, { expireAfterSeconds: 0 });
const challenge = schema({ user_id: String, kind: String, hash: String, attempts: { type: Number, default: 0 }, expires: Date, sent_at: Date }); challenge.index({ user_id: 1, kind: 1 }, { unique: true }); challenge.index({ expires: 1 }, { expireAfterSeconds: 0 });
const favorite = schema({ user_id: String, listing_id: String }); favorite.index({ user_id: 1, listing_id: 1 }, { unique: true });
const block = schema({ blocker_id: String, blocked_id: String }); block.index({ blocker_id: 1, blocked_id: 1 }, { unique: true });
const read = schema({ user_id: String, conversation_id: String, last_read_at: Date, notified_at: Date }); read.index({ user_id: 1, conversation_id: 1 }, { unique: true });
const media = schema({ owner_id: { type: String, index: true }, conversation_id: String, visibility: String, mime: String, bytes: Number, data: { type: Buffer, select: false }, created_at: { type: Date, default: Date.now } });
const ticket = schema({ hash: { type: String, unique: true }, user_id: String, session_id: String, media_id: String, expires: Date }); ticket.index({ expires: 1 }, { expireAfterSeconds: 0 });
const rate = new Schema({ _id: String, count: Number, expires: Date }, { versionKey: false }); rate.index({ expires: 1 }, { expireAfterSeconds: 0 });
const oauth = schema({ hash: { type: String, unique: true }, provider: String, redirect: String, challenge: String, user_id: String, kind: String, expires: Date }); oauth.index({ expires: 1 }, { expireAfterSeconds: 0 });
const offer = schema({
 request_id: { type: String, required: true },
 provider_id: { type: String, required: true },
 message: { type: String, default: '' },
 price: { type: Number, required: true },
 unit: { type: String, default: '' },
 status: { type: String, default: 'pending' },
 created_at: { type: Date, default: Date.now },
 updated_at: { type: Date, default: Date.now },
});
offer.index({ request_id: 1, provider_id: 1 }, { unique: true });
offer.index({ request_id: 1, status: 1, created_at: -1 });
const order = schema({
 request_id: { type: String, required: true },
 offer_id: { type: String, required: true, unique: true },
 customer_id: { type: String, required: true },
 provider_id: { type: String, required: true },
 agreed_price: { type: Number, required: true },
 unit: { type: String, default: '' },
 status: { type: String, default: 'accepted' },
 created_at: { type: Date, default: Date.now },
 updated_at: { type: Date, default: Date.now },
 completed_at: Date,
});
order.index({ request_id: 1 }, { unique: true });
order.index({ customer_id: 1, status: 1, updated_at: -1 });
order.index({ provider_id: 1, status: 1, updated_at: -1 });
const review = schema({
 order_id: { type: String, required: true, unique: true },
 author_id: { type: String, required: true, index: true },
 provider_id: { type: String, required: true },
 category: String,
 rating: { type: Number, required: true, min: 1, max: 5 },
 text: { type: String, default: '' },
 status: { type: String, enum: ['published','hidden'], default: 'published' },
 created_at: { type: Date, default: Date.now },
 updated_at: { type: Date, default: Date.now },
});
review.index({ provider_id: 1, status: 1, created_at: -1 });
const report = schema({ reporter_id: String, listing_id: String, reported_id: String, reason: String, status: { type: String, enum: ['open','resolved'], default: 'open' }, resolution: String, resolved_at: Date, created_at: { type: Date, default: Date.now } });
report.index({ status: 1, created_at: -1 });
const audit = schema({ admin_id: String, admin_email: String, action: String, target: String, target_id: String, title: String, note: String, created_at: { type: Date, default: Date.now } });
audit.index({ created_at: -1 });
const defs = { User: user, Listing: listing, Conversation: conversation, Message: message, Session: session, Challenge: challenge, Favorite: favorite, Block: block, Read: read, Media: media, Ticket: ticket, Rate: rate, OAuth: oauth,
 Report: report, Review: review, Audit: audit,
 Consent: schema({ user_id: String, type: String, value: Boolean, version: String, created_at: { type: Date, default: Date.now } }),
 Offer: offer, Order: order };
module.exports = Object.fromEntries(Object.entries(defs).map(([n,s]) => [n,mongoose.model('Kladka'+n,s,'kladka_'+n.toLowerCase())]));
