export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

// Journal tables share UUID and timestamp defaults. All application calls use the RPCs below.
type JournalRow = { id: string; created_at: string; updated_at: string };
type JournalTable<Fields, RequiredKeys extends keyof Fields = keyof Fields> = {
  Row: JournalRow & Fields;
  Insert: Pick<Fields, RequiredKeys> & Partial<JournalRow & Fields>;
  Update: Partial<JournalRow & Fields>;
  Relationships: [];
};
type JournalTopic = { name: string; slug: string };
type JournalPost = {
  title: string;
  slug: string;
  kind: 'blog' | 'news';
  category_id: string | null;
  author: string;
  excerpt: string;
  body: Json;
  minutes: number;
  cover_url: string | null;
  cover_alt: string;
  cover_caption: string;
  cover_focus: 'top' | 'center' | 'bottom';
  seo_title: string;
  seo_description: string;
  featured: boolean;
  comments_enabled: boolean;
  status: 'draft' | 'published' | 'scheduled';
  publish_at: string | null;
  version: number;
};

export interface Database {
  public: {
    Tables: {
      journal_categories: JournalTable<JournalTopic>;
      journal_tags: JournalTable<JournalTopic>;
      journal_media: JournalTable<{ url: string; object_key: string; width: number; height: number }>;
      journal_posts: JournalTable<JournalPost,
        'title' | 'slug' | 'kind' | 'author' | 'excerpt' | 'body' | 'minutes' | 'cover_focus' | 'status'>;
      journal_post_tags: JournalTable<{ post_id: string; tag_id: string }>;
      journal_post_media: JournalTable<{ post_id: string; media_id: string }>;
      journal_comments: JournalTable<{
        post_id: string; user_id: string | null; name: string; message: string;
        status: 'pending' | 'approved' | 'rejected';
      }, 'post_id' | 'name' | 'message'>;
      journal_audit: JournalTable<{ actor: string | null; action: string; record_id: string }, 'action' | 'record_id'>;
      categories: {
        Row: {
          id: string;
          slug: 'bridal' | 'naturals' | 'coconut-oil';
          name: string;
          tagline: string | null;
          description: string | null;
          parent_id: string | null;
          sort_order: number;
          is_active: boolean;
          seo_title: string | null;
          seo_description: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: 'bridal' | 'naturals' | 'coconut-oil';
          name: string;
          tagline?: string | null;
          description?: string | null;
          parent_id?: string | null;
          sort_order?: number;
          is_active?: boolean;
          seo_title?: string | null;
          seo_description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: 'bridal' | 'naturals' | 'coconut-oil';
          name?: string;
          tagline?: string | null;
          description?: string | null;
          parent_id?: string | null;
          sort_order?: number;
          is_active?: boolean;
          seo_title?: string | null;
          seo_description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      products: {
        Row: {
          id: string;
          category_id: string;
          slug: string;
          name: string;
          short_description: string | null;
          description: string | null;
          attributes: Record<string, unknown>;
          option_names: string[];
          badge: string | null;
          is_active: boolean;
          is_featured: boolean;
          seo_title: string | null;
          seo_description: string | null;
          seo_keywords: string[];
          thumbnail_url: string | null;
          created_at: string;
          updated_at: string;
          search_vector: unknown | null;
        };
        Insert: {
          id?: string;
          category_id: string;
          slug: string;
          name: string;
          short_description?: string | null;
          description?: string | null;
          attributes?: Record<string, unknown>;
          option_names?: string[];
          badge?: string | null;
          is_active?: boolean;
          is_featured?: boolean;
          seo_title?: string | null;
          seo_description?: string | null;
          seo_keywords?: string[];
          thumbnail_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          category_id?: string;
          slug?: string;
          name?: string;
          short_description?: string | null;
          description?: string | null;
          attributes?: Record<string, unknown>;
          option_names?: string[];
          badge?: string | null;
          is_active?: boolean;
          is_featured?: boolean;
          seo_title?: string | null;
          seo_description?: string | null;
          seo_keywords?: string[];
          thumbnail_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      product_variants: {
        Row: {
          id: string;
          product_id: string;
          sku: string;
          label: string;
          option_values: Record<string, string>;
          price_paise: number;
          compare_at_price_paise: number | null;
          stock: number;
          net_quantity: number | null;
          net_unit: 'g' | 'ml' | 'piece' | null;
          is_active: boolean;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          sku: string;
          label: string;
          option_values?: Record<string, string>;
          price_paise: number;
          compare_at_price_paise?: number | null;
          stock?: number;
          net_quantity?: number | null;
          net_unit?: 'g' | 'ml' | 'piece' | null;
          is_active?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string;
          sku?: string;
          label?: string;
          option_values?: Record<string, string>;
          price_paise?: number;
          compare_at_price_paise?: number | null;
          stock?: number;
          net_quantity?: number | null;
          net_unit?: 'g' | 'ml' | 'piece' | null;
          is_active?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      product_images: {
        Row: {
          id: string;
          product_id: string;
          variant_id: string | null;
          color: string | null;
          storage_path: string | null;
          alt: string;
          sort_order: number;
          is_primary: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          variant_id?: string | null;
          color?: string | null;
          storage_path?: string | null;
          alt?: string;
          sort_order?: number;
          is_primary?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string;
          variant_id?: string | null;
          color?: string | null;
          storage_path?: string | null;
          alt?: string;
          sort_order?: number;
          is_primary?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          name: string | null;
          phone: string;
          email: string | null;
          profile_completed: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          name?: string | null;
          phone: string;
          email?: string | null;
          profile_completed?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string | null;
          phone?: string;
          email?: string | null;
          profile_completed?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      otp_requests: {
        Row: {
          id: string;
          phone: string;
          otp_hash: string;
          expires_at: string;
          attempts: number;
          consumed_at: string | null;
          ip: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          phone: string;
          otp_hash: string;
          expires_at: string;
          attempts?: number;
          consumed_at?: string | null;
          ip?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          phone?: string;
          otp_hash?: string;
          expires_at?: string;
          attempts?: number;
          consumed_at?: string | null;
          ip?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      cart_items: {
        Row: {
          id: string;
          user_id: string;
          variant_id: string;
          qty: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          variant_id: string;
          qty: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          variant_id?: string;
          qty?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      wishlist_items: {
        Row: {
          user_id: string;
          product_id: string;
          created_at: string;
        };
        Insert: {
          user_id: string;
          product_id: string;
          created_at?: string;
        };
        Update: {
          user_id?: string;
          product_id?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      addresses: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          phone: string;
          line1: string;
          line2: string | null;
          landmark: string | null;
          city: string;
          state: string;
          pincode: string;
          latitude: number;
          longitude: number;
          is_default: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          phone: string;
          line1: string;
          line2?: string | null;
          landmark?: string | null;
          city: string;
          state: string;
          pincode: string;
          latitude: number;
          longitude: number;
          is_default?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          phone?: string;
          line1?: string;
          line2?: string | null;
          landmark?: string | null;
          city?: string;
          state?: string;
          pincode?: string;
          latitude?: number;
          longitude?: number;
          is_default?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      coupons: {
        Row: {
          id: string;
          code: string;
          type: 'PERCENT' | 'FLAT';
          value: number;
          max_discount_paise: number | null;
          min_order_paise: number;
          valid_from: string;
          valid_to: string;
          is_active: boolean;
          used_count: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          code: string;
          type: 'PERCENT' | 'FLAT';
          value: number;
          max_discount_paise?: number | null;
          min_order_paise?: number;
          valid_from: string;
          valid_to: string;
          is_active?: boolean;
          used_count?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          code?: string;
          type?: 'PERCENT' | 'FLAT';
          value?: number;
          max_discount_paise?: number | null;
          min_order_paise?: number;
          valid_from?: string;
          valid_to?: string;
          is_active?: boolean;
          used_count?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      orders: {
        Row: {
          id: string;
          order_number: string;
          user_id: string;
          address_snapshot: Record<string, unknown>;
          notify_phone: string;
          notify_email: string | null;
          subtotal_paise: number;
          coupon_code: string | null;
          discount_paise: number;
          total_paise: number;
          payment_method: 'RAZORPAY' | 'COD';
          payment_status: 'PENDING' | 'PAID';
          order_status: 'PENDING_PAYMENT' | 'CONFIRMED' | 'PROCESSING' | 'DELIVERED' | 'CANCELLED';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          order_number?: string;
          user_id: string;
          address_snapshot: Record<string, unknown>;
          notify_phone: string;
          notify_email?: string | null;
          subtotal_paise: number;
          coupon_code?: string | null;
          discount_paise?: number;
          total_paise: number;
          payment_method?: 'RAZORPAY' | 'COD';
          payment_status?: 'PENDING' | 'PAID';
          order_status?: 'PENDING_PAYMENT' | 'CONFIRMED' | 'PROCESSING' | 'DELIVERED' | 'CANCELLED';
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          order_number?: string;
          user_id?: string;
          address_snapshot?: Record<string, unknown>;
          notify_phone?: string;
          notify_email?: string | null;
          subtotal_paise?: number;
          coupon_code?: string | null;
          discount_paise?: number;
          total_paise?: number;
          payment_method?: 'RAZORPAY' | 'COD';
          payment_status?: 'PENDING' | 'PAID';
          order_status?: 'PENDING_PAYMENT' | 'CONFIRMED' | 'PROCESSING' | 'DELIVERED' | 'CANCELLED';
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      order_items: {
        Row: {
          id: string;
          order_id: string;
          product_id: string;
          variant_id: string;
          name_snapshot: string;
          variant_label_snapshot: string;
          sku_snapshot: string;
          image_path_snapshot: string | null;
          qty: number;
          unit_price_paise: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          order_id: string;
          product_id: string;
          variant_id: string;
          name_snapshot: string;
          variant_label_snapshot: string;
          sku_snapshot: string;
          image_path_snapshot?: string | null;
          qty: number;
          unit_price_paise: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          order_id?: string;
          product_id?: string;
          variant_id?: string;
          name_snapshot?: string;
          variant_label_snapshot?: string;
          sku_snapshot?: string;
          image_path_snapshot?: string | null;
          qty?: number;
          unit_price_paise?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      order_status_history: {
        Row: {
          id: string;
          order_id: string;
          status: string;
          note: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          order_id: string;
          status: string;
          note?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          order_id?: string;
          status?: string;
          note?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      payments: {
        Row: {
          id: string;
          order_id: string;
          razorpay_order_id: string;
          razorpay_payment_id: string | null;
          status: 'CREATED' | 'CAPTURED' | 'FAILED';
          amount_paise: number;
          method: string | null;
          raw_payload: Json | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          order_id: string;
          razorpay_order_id: string;
          razorpay_payment_id?: string | null;
          status?: 'CREATED' | 'CAPTURED' | 'FAILED';
          amount_paise: number;
          method?: string | null;
          raw_payload?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          order_id?: string;
          razorpay_order_id?: string;
          razorpay_payment_id?: string | null;
          status?: 'CREATED' | 'CAPTURED' | 'FAILED';
          amount_paise?: number;
          method?: string | null;
          raw_payload?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      reviews: {
        Row: {
          id: string;
          product_id: string;
          user_id: string;
          rating: number;
          comment: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          user_id: string;
          rating: number;
          comment: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string;
          user_id?: string;
          rating?: number;
          comment?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          order_id: string;
          channel: 'WHATSAPP' | 'EMAIL';
          recipient: string;
          template: string;
          payload: Json;
          status: 'PENDING' | 'SENT' | 'FAILED';
          attempts: number;
          last_error: string | null;
          created_at: string;
          sent_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          order_id: string;
          channel: 'WHATSAPP' | 'EMAIL';
          recipient: string;
          template: string;
          payload: Json;
          status?: 'PENDING' | 'SENT' | 'FAILED';
          attempts?: number;
          last_error?: string | null;
          created_at?: string;
          sent_at?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          order_id?: string;
          channel?: 'WHATSAPP' | 'EMAIL';
          recipient?: string;
          template?: string;
          payload?: Json;
          status?: 'PENDING' | 'SENT' | 'FAILED';
          attempts?: number;
          last_error?: string | null;
          created_at?: string;
          sent_at?: string | null;
        };
        Relationships: [];
      };
      site_banners: {
        Row: {
          id: string;
          text: string;
          highlight_text: string | null;
          link_url: string | null;
          badge_text: string | null;
          bg_color: string;
          text_color: string;
          is_active: boolean;
          starts_at: string;
          ends_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          text: string;
          highlight_text?: string | null;
          link_url?: string | null;
          badge_text?: string | null;
          bg_color?: string;
          text_color?: string;
          is_active?: boolean;
          starts_at?: string;
          ends_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          text?: string;
          highlight_text?: string | null;
          link_url?: string | null;
          badge_text?: string | null;
          bg_color?: string;
          text_color?: string;
          is_active?: boolean;
          starts_at?: string;
          ends_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      site_settings: {
        Row: {
          key: string;
          value: Json;
          updated_at: string;
        };
        Insert: {
          key: string;
          value: Json;
          updated_at?: string;
        };
        Update: {
          key?: string;
          value?: Json;
          updated_at?: string;
        };
        Relationships: [];
      };
      shipments: {
        Row: {
          id: string;
          order_id: string;
          provider: string;
          provider_order_id: string | null;
          tracking_url: string | null;
          status: string;
          last_error: string | null;
          attempts: number;
          raw_payload: Json | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          order_id: string;
          provider?: string;
          provider_order_id?: string | null;
          tracking_url?: string | null;
          status?: string;
          last_error?: string | null;
          attempts?: number;
          raw_payload?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          order_id?: string;
          provider?: string;
          provider_order_id?: string | null;
          tracking_url?: string | null;
          status?: string;
          last_error?: string | null;
          attempts?: number;
          raw_payload?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      journal_cards: {
        Row: Omit<JournalRow & JournalPost, 'body' | 'created_at' | 'seo_title' | 'seo_description'> & {
          category: Json; tags: Json; comment_count: number;
        };
        Relationships: [];
      };
      public_reviews: {
        Row: {
          id: string;
          product_id: string;
          rating: number;
          comment: string;
          created_at: string;
          reviewer_name: string;
        };
        Relationships: [];
      };
      product_rating_summary: {
        Row: {
          product_id: string;
          avg_rating: number;
          review_count: number;
        };
        Relationships: [];
      };
    };
    Functions: {
      journal_save_post: { Args: { data: Json }; Returns: string };
      journal_admin: { Args: { payload: Json }; Returns: boolean };
      journal_list: { Args: { payload: Json }; Returns: Json };
      journal_post: { Args: { payload: Json }; Returns: Json };
      journal_topics: { Args: { payload: Json }; Returns: Json };
      journal_comments: { Args: { payload: Json }; Returns: Json };
      journal_comment: { Args: { payload: Json }; Returns: Json };
      journal_sitemap: { Args: { payload: Json }; Returns: Json };
      journal_write: { Args: { payload: Json }; Returns: Json };
      next_order_number: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      confirm_payment: {
        Args: {
          p_razorpay_order_id: string;
          p_razorpay_payment_id: string;
          p_method?: string | null;
          p_raw_payload?: Json | null;
        };
        Returns: Json;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
