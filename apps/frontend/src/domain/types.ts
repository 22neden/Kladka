export type ListingKind = 'service' | 'request';
export type ListingStatus = 'active' | 'closed' | 'hidden';
export type CategoryId = 'demolition' | 'foundation' | 'building' | 'roof' | 'electric' | 'plumbing' | 'ventilation' | 'rough' | 'drywall' | 'tile' | 'painting' | 'flooring' | 'windows' | 'landscape';
export type Urgency = 'any' | 'urgent' | 'week' | 'month';
export type Profile = {
  id: string;
  name: string;
  city: string;
  bio: string;
  role: 'customer' | 'professional';
  avatar_url?: string;
  specialties?: CategoryId[];
  experience_years?: number;
  availability?: 'available' | 'busy';
  provider_type?: ProviderType;
  team_size?: number;
  /** Counted by the server from finished orders; a profile without reviews has no rating. */
  rating?: number;
  reviews?: number;
  jobs?: number;
  /** Set by an administrator after a check; the server never accepts it from the profile form. */
  trusted?: boolean;
};
export type ProviderType = 'master' | 'team';
export type Listing = {
  id: string;
  owner_id: string;
  kind: ListingKind;
  title: string;
  description: string;
  category: CategoryId;
  city: string;
  price: number | null;
  unit: string;
  images: string[];
  team_name: string;
  status: ListingStatus;
  moderation_status?: 'pending' | 'approved' | 'rejected';
  /** Why the listing was rejected; only its owner receives it. */
  moderation_note?: string;
  created_at: string;
  work_items?: string[];
  urgency?: 'urgent' | 'week' | 'month';
  /** The day the work should be ready by, «2026-12-30»; only for requests. */
  needed_by?: string | null;
};
export type Conversation = {
  id: string;
  participant_a: string;
  participant_b: string;
  listing_id: string | null;
  updated_at: string;
  created_at: string;
};
export type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  image_path: string | null;
  created_at: string;
};
export type OfferStatus = 'pending' | 'accepted' | 'rejected' | 'withdrawn';
export type Offer = {
  id: string;
  request_id: string;
  provider_id: string;
  message: string;
  price: number;
  unit: string;
  status: OfferStatus;
  created_at: string;
  updated_at: string;
};
export type OrderStatus = 'accepted' | 'in_progress' | 'completed' | 'cancelled';
export type Order = {
  id: string;
  request_id: string;
  offer_id: string;
  customer_id: string;
  provider_id: string;
  agreed_price: number;
  unit: string;
  status: OrderStatus;
  created_at: string;
  updated_at: string;
  completed_at?: string;
};
/** Left by the customer after a completed order. */
export type Review = {
  id: string;
  order_id: string;
  author_id: string;
  provider_id: string;
  category: CategoryId;
  rating: number;
  text: string;
  created_at: string;
  updated_at: string;
};
export type AccountSettings = { phone: string; newsletter_opt_in: boolean; email_notifications?: boolean };
export type LocalData = {
  settings?: AccountSettings;
  profile: Profile;
  listings: Listing[];
  conversations: Conversation[];
  messages: Message[];
  offers: Offer[];
  orders: Order[];
  reviews?: Review[];
  favorites: string[];
  blocked: string[];
  readAt: Record<string, string>;
};
export type NewListing = Omit<Listing, 'id' | 'owner_id' | 'status' | 'created_at'>;
export type TabName = 'catalog' | 'requests' | 'create' | 'chats' | 'profile';
export type Route =
  | { name: 'tabs' }
  | { name: 'requests' }
  | { name: 'listing'; id: string }
  | { name: 'chat'; id: string }
  | { name: 'edit'; id?: string; kind?: ListingKind }
  | { name: 'favorites' }
  | { name: 'mine' }
  | { name: 'editProfile' }
  | { name: 'about' }
  | { name: 'settings' }
  /** `request` — the own request this master is being chosen for. */
  | { name: 'publicProfile'; id: string; request?: string }
  /** `browse` opens the search from its top, otherwise it scrolls to the results. */
  | { name: 'search'; kind: ListingKind | 'master'; category?: CategoryId; city?: string; query?: string; provider?: ProviderType; browse?: boolean };
