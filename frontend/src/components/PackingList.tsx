import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Baby,
  Backpack,
  Bike,
  Briefcase,
  Camera,
  Check,
  CheckCircle2,
  Compass,
  Dumbbell,
  HeartPulse,
  Footprints,
  Heart,
  Laptop,
  Luggage,
  Mountain,
  Music,
  Package,
  Plus,
  Shirt,
  Sparkles,
  Tent,
  Trash2,
  Umbrella,
  Utensils,
  Wind,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  fetchPackingLists,
  PackingCategory,
  PackingItem,
  savePackingLists,
} from '../api';

interface PackingTemplate {
  id: string;
  name: string;
  icon: string;
  items: string[];
}

const makeItems = (prefix: string, names: string[]): PackingItem[] =>
  names.map((name, idx) => ({
    id: `${prefix}-${idx}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    name,
    quantity: 1,
    packed: false,
  }));

const DEFAULT_LISTS: PackingCategory[] = [
  {
    id: 'clothing',
    name: 'Clothing',
    icon: 'shirt',
    items: makeItems('clothing', [
      'T-Shirts',
      'Shirts',
      'Jeans',
      'Pants',
      'Shorts',
      'Dress',
      'Hoodie',
      'Jacket',
      'Rain Jacket',
      'Pyjamas',
      'Underwear',
      'Socks',
      'Hat',
      'Flip Flops',
      'Walking Shoes',
      'Heels',
    ]),
  },
  {
    id: 'essentials',
    name: 'Essentials',
    icon: 'compass',
    items: makeItems('essentials', [
      'Aadhaar / Government ID',
      'Passport / Tickets',
      'Wallet & Cash (INR)',
      'Credit / Debit Cards',
      'Phone & Charger',
      'Power Bank',
      'Travel Adapter',
      'Sunglasses',
      'Reusable Water Bottle',
      'Daypack / Backpack',
      'Umbrella',
      'Travel Insurance Copy',
      'Emergency Contacts',
      'Padlock',
      'Ziplock Bags',
    ]),
  },
  {
    id: 'toiletries',
    name: 'Toiletries',
    icon: 'sparkles',
    items: makeItems('toiletries', [
      'Toothbrush & Toothpaste',
      'Face Wash',
      'Moisturizer',
      'Sunscreen (SPF 50)',
      'Deodorant',
      'Shampoo & Conditioner',
      'Dry Shampoo',
      'Hairbrush',
      'Lip Balm',
      'Hand Sanitizer',
      'Wet Wipes',
      'Tissues',
      'Cotton Pads',
      'Contacts & Solution',
      'Floss',
      'Nail Clippers',
      'Make-up',
      'Female Hygiene Products',
    ]),
  },
];

const PACKING_TEMPLATES: PackingTemplate[] = [
  { id: 'baby', name: 'Baby', icon: 'baby', items: ['Diapers', 'Baby Wipes', 'Formula / Bottle', 'Baby Blanket', 'Extra Onesies', 'Pacifier'] },
  { id: 'beach', name: 'Beach', icon: 'umbrella', items: ['Swimwear', 'Beach Towel', 'Sunscreen', 'Flip Flops', 'Waterproof Phone Pouch', 'Aloe Vera Gel'] },
  { id: 'business', name: 'Business', icon: 'briefcase', items: ['Blazer / Suit', 'Formal Shoes', 'Laptop & Charger', 'Notebook & Pen', 'Business Cards', 'Portable Steamer'] },
  { id: 'camping', name: 'Camping', icon: 'tent', items: ['Tent & Stakes', 'Sleeping Bag', 'Headlamp / Flashlight', 'Insect Repellent', 'Multi-tool', 'Matches / Lighter'] },
  { id: 'carry-on', name: 'Carry-on', icon: 'luggage', items: ['Neck Pillow', 'Eye Mask', 'Earplugs', 'Headphones', 'Snacks', 'Empty Water Bottle'] },
  { id: 'crossfit', name: 'Crossfit', icon: 'dumbbell', items: ['Training Shoes', 'Jump Rope', 'Wrist Wraps', 'Workout Clothes', 'Shaker Bottle', 'Microfiber Towel'] },
  { id: 'cycling', name: 'Cycling', icon: 'bike', items: ['Helmet', 'Cycling Gloves', 'Padded Shorts', 'Water Bottle', 'Repair Kit', 'Sunglasses'] },
  { id: 'electronics', name: 'Electronics', icon: 'laptop', items: ['Laptop', 'Universal Adapter', 'Power Bank', 'USB-C Cables', 'Earbuds / Headphones', 'Extension Cord'] },
  { id: 'fancy-dinner', name: 'Fancy Dinner', icon: 'utensils', items: ['Evening Outfit', 'Dress Shoes', 'Perfume / Cologne', 'Watch / Jewelry', 'Clutch / Small Bag'] },
  { id: 'first-aid', name: 'First aid', icon: 'first-aid', items: ['Band-Aids', 'Antiseptic Cream', 'Pain Relievers', 'Motion Sickness Tabs', 'ORS Packets', 'Personal Medications'] },
  { id: 'food', name: 'Food', icon: 'utensils', items: ['Dry Fruits & Nuts', 'Energy Bars', 'Instant Coffee / Tea', 'Reusable Cutlery', 'Collapsible Container'] },
  { id: 'gym', name: 'Gym', icon: 'dumbbell', items: ['Gym Shoes', 'Activewear', 'Gym Towel', 'Resistance Bands', 'Water Bottle'] },
  { id: 'hiking', name: 'Hiking', icon: 'mountain', items: ['Trekking Shoes', 'Wool Socks', 'Thermal Layer', 'Trekking Poles', 'Rain Poncho', 'Trail Mix'] },
  { id: 'kids', name: 'Kids', icon: 'heart', items: ['Extra Clothes', 'Favorite Toy / Book', 'Snacks', 'Wet Wipes', 'Kids Sunscreen', 'Small Backpack'] },
  { id: 'kitesurfing', name: 'Kitesurfing', icon: 'wind', items: ['Rash Guard', 'Boardshorts', 'Reef-safe Sunscreen', 'Dry Bag', 'Microfiber Poncho'] },
  { id: 'make-up', name: 'Make-up', icon: 'sparkles', items: ['Foundation / BB Cream', 'Concealer', 'Mascara', 'Lipstick / Tint', 'Makeup Remover', 'Travel Brushes'] },
  { id: 'motorcycling', name: 'Motorcycling', icon: 'bike', items: ['Riding Jacket', 'Riding Gloves', 'Helmet & Visor Cleaner', 'Knee Guards', 'Bungee Cords', 'Rain Gear'] },
  { id: 'music-festival', name: 'Music Festival', icon: 'music', items: ['Earplugs', 'Portable Fan', 'Crossbody Bag', 'Power Bank', 'Comfortable Sneakers', 'Poncho'] },
  { id: 'photography', name: 'Photography', icon: 'camera', items: ['Camera Body', 'Extra Lenses', 'SD Cards', 'Spare Batteries', 'Compact Tripod', 'Lens Cleaning Kit'] },
  { id: 'running', name: 'Running', icon: 'footprints', items: ['Running Shoes', 'Running Socks', 'Shorts / Leggings', 'Running Belt', 'Electrolytes'] },
];

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  shirt: Shirt,
  compass: Compass,
  sparkles: Sparkles,
  baby: Baby,
  umbrella: Umbrella,
  briefcase: Briefcase,
  tent: Tent,
  luggage: Luggage,
  dumbbell: Dumbbell,
  bike: Bike,
  laptop: Laptop,
  utensils: Utensils,
  'first-aid': HeartPulse,
  mountain: Mountain,
  heart: Heart,
  wind: Wind,
  music: Music,
  camera: Camera,
  footprints: Footprints,
  backpack: Backpack,
  package: Package,
};

interface PackingListProps {
  tripKey: string;
  tripLabel: string;
}

export const PackingList: React.FC<PackingListProps> = ({ tripKey, tripLabel }) => {
  const { user } = useAuth();
  const storageKey = `otter_packing_${tripKey}`;

  const [lists, setLists] = useState<PackingCategory[]>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_LISTS;
  });

  const [activeCategoryId, setActiveCategoryId] = useState<string>(lists[0]?.id || 'clothing');
  const [newItemText, setNewItemText] = useState('');
  const [showTemplatesModal, setShowTemplatesModal] = useState(false);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customListName, setCustomListName] = useState('');
  const [syncStatus, setSyncStatus] = useState<'idle' | 'loading' | 'saving' | 'saved' | 'error'>('idle');
  const hydratedRef = useRef(false);

  // Load from backend user database when signed in
  useEffect(() => {
    let cancelled = false;
    hydratedRef.current = false;

    const load = async () => {
      if (!user) {
        hydratedRef.current = true;
        return;
      }
      setSyncStatus('loading');
      try {
        const saved = await fetchPackingLists(tripKey);
        if (!cancelled && saved && saved.lists.length > 0) {
          setLists(saved.lists);
          setActiveCategoryId(saved.lists[0].id);
          setSyncStatus('saved');
        } else if (!cancelled) {
          setSyncStatus('idle');
        }
      } catch {
        if (!cancelled) setSyncStatus('error');
      } finally {
        if (!cancelled) hydratedRef.current = true;
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [user, tripKey]);

  // Persist to localStorage + debounced save to backend user DB when signed in
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(lists));
    } catch {
      // ignore
    }

    if (!user || !hydratedRef.current) return;

    setSyncStatus('saving');
    const timer = window.setTimeout(async () => {
      try {
        await savePackingLists(tripKey, tripLabel, lists);
        setSyncStatus('saved');
      } catch {
        setSyncStatus('error');
      }
    }, 450);

    return () => window.clearTimeout(timer);
  }, [lists, user, tripKey, tripLabel, storageKey]);

  const activeCategory = useMemo(
    () => lists.find((l) => l.id === activeCategoryId) || lists[0],
    [lists, activeCategoryId]
  );

  const overallStats = useMemo(() => {
    const total = lists.reduce((acc, cat) => acc + cat.items.length, 0);
    const packed = lists.reduce(
      (acc, cat) => acc + cat.items.filter((i) => i.packed).length,
      0
    );
    const pct = total > 0 ? Math.round((packed / total) * 100) : 0;
    return { total, packed, pct };
  }, [lists]);

  const activeStats = useMemo(() => {
    if (!activeCategory) return { total: 0, packed: 0, pct: 0 };
    const total = activeCategory.items.length;
    const packed = activeCategory.items.filter((i) => i.packed).length;
    const pct = total > 0 ? Math.round((packed / total) * 100) : 0;
    return { total, packed, pct };
  }, [activeCategory]);

  const toggleItem = (itemId: string) => {
    if (!activeCategory) return;
    setLists((prev) =>
      prev.map((cat) =>
        cat.id === activeCategory.id
          ? {
              ...cat,
              items: cat.items.map((item) =>
                item.id === itemId ? { ...item, packed: !item.packed } : item
              ),
            }
          : cat
      )
    );
  };

  const adjustQuantity = (itemId: string, delta: number) => {
    if (!activeCategory) return;
    setLists((prev) =>
      prev.map((cat) =>
        cat.id === activeCategory.id
          ? {
              ...cat,
              items: cat.items.map((item) =>
                item.id === itemId
                  ? { ...item, quantity: Math.max(1, item.quantity + delta) }
                  : item
              ),
            }
          : cat
      )
    );
  };

  const removeItem = (itemId: string) => {
    if (!activeCategory) return;
    setLists((prev) =>
      prev.map((cat) =>
        cat.id === activeCategory.id
          ? { ...cat, items: cat.items.filter((i) => i.id !== itemId) }
          : cat
      )
    );
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newItemText.trim();
    if (!trimmed || !activeCategory) return;
    const nextItem: PackingItem = {
      id: `${activeCategory.id}-${Date.now()}`,
      name: trimmed,
      quantity: 1,
      packed: false,
    };
    setLists((prev) =>
      prev.map((cat) =>
        cat.id === activeCategory.id ? { ...cat, items: [...cat.items, nextItem] } : cat
      )
    );
    setNewItemText('');
  };

  const handleSelectTemplate = (tpl: PackingTemplate) => {
    const existing = lists.find((l) => l.id === tpl.id);
    if (existing) {
      setActiveCategoryId(existing.id);
      setShowTemplatesModal(false);
      return;
    }
    const newCat: PackingCategory = {
      id: tpl.id,
      name: tpl.name,
      icon: tpl.icon,
      items: makeItems(tpl.id, tpl.items),
    };
    setLists((prev) => [...prev, newCat]);
    setActiveCategoryId(newCat.id);
    setShowTemplatesModal(false);
  };

  const handleCreateCustomList = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customListName.trim();
    if (!trimmed) return;
    const id = `custom-${Date.now()}`;
    const newCat: PackingCategory = {
      id,
      name: trimmed,
      icon: 'package',
      items: [],
    };
    setLists((prev) => [...prev, newCat]);
    setActiveCategoryId(id);
    setCustomListName('');
    setShowCustomForm(false);
    setShowTemplatesModal(false);
  };

  const handleDeleteCategory = (catId: string) => {
    if (lists.length <= 1) return;
    const next = lists.filter((l) => l.id !== catId);
    setLists(next);
    if (activeCategoryId === catId && next[0]) {
      setActiveCategoryId(next[0].id);
    }
  };

  return (
    <div className="w-full rounded-3xl bg-white border border-[#DDD6FE] shadow-sm overflow-hidden">
      {/* Top Sync Banner */}
      <div className="px-5 py-3 bg-[#F5F3FF] border-b border-[#EDE9FE] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Luggage className="w-4 h-4 text-[#7C3AED]" />
          <span className="text-sm font-semibold text-[#2E1065]">{tripLabel} · Packing</span>
        </div>

        <div className="text-xs flex items-center gap-2">
          {user ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-[#DDD6FE] text-[#5B21B6]">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#7C3AED]" />
              {syncStatus === 'saving'
                ? 'Saving to account...'
                : syncStatus === 'loading'
                ? 'Loading saved lists...'
                : syncStatus === 'error'
                ? 'Saved locally (retry on change)'
                : 'Saved to your account'}
            </span>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white transition-colors"
            >
              Sign in to save to your account
            </Link>
          )}
        </div>
      </div>

      {/* Main Two-Column Packing Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#EDE9FE]">
        {/* Left: Categories & Overall Progress */}
        <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col gap-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl text-[#2E1065]">Packing list</h2>
              <p className="text-xs text-[#6B5B8A] mt-0.5">
                {overallStats.packed} of {overallStats.total} items packed
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowCustomForm(false);
                setShowTemplatesModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F5F3FF] hover:bg-[#EDE9FE] border border-[#C4B5FD] text-xs font-medium text-[#6D28D9] transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New list</span>
            </button>
          </div>

          {/* Overall progress bar */}
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-[#7C3AED] w-9">{overallStats.pct}%</span>
            <div className="flex-1 h-1.5 rounded-full bg-[#EDE9FE] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#5B21B6] via-[#7C3AED] to-[#A78BFA] transition-all duration-300"
                style={{ width: `${overallStats.pct}%` }}
              />
            </div>
          </div>

          {/* Category cards grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 gap-3">
            {lists.map((cat) => {
              const Icon = ICON_MAP[cat.icon] || Package;
              const isSelected = activeCategory?.id === cat.id;
              const catPacked = cat.items.filter((i) => i.packed).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategoryId(cat.id)}
                  className={`p-4 rounded-2xl border flex flex-col items-center justify-center gap-2 text-center transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#F5F3FF] border-[#7C3AED] ring-2 ring-[#7C3AED]/15 shadow-sm'
                      : 'bg-white border-[#EDE9FE] hover:border-[#C4B5FD] hover:bg-[#FAF8FF]'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center border ${
                      isSelected
                        ? 'bg-[#7C3AED] text-white border-[#7C3AED]'
                        : 'bg-[#F5F3FF] text-[#6D28D9] border-[#DDD6FE]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#2E1065] line-clamp-1">{cat.name}</p>
                    <p className="text-[11px] text-[#6B5B8A] mt-0.5">
                      {catPacked} / {cat.items.length}
                    </p>
                  </div>
                </button>
              );
            })}

            {/* Dashed Add New List Card */}
            <button
              type="button"
              onClick={() => {
                setShowCustomForm(false);
                setShowTemplatesModal(true);
              }}
              className="p-4 rounded-2xl border border-dashed border-[#C4B5FD] bg-[#FAF8FF] hover:bg-[#F5F3FF] flex flex-col items-center justify-center gap-2 text-center transition-colors cursor-pointer"
            >
              <div className="w-10 h-10 rounded-full bg-white border border-[#DDD6FE] flex items-center justify-center text-[#7C3AED]">
                <Plus className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#5B21B6]">New list</p>
                <p className="text-[11px] text-[#7C3AED]/80 mt-0.5">Add a list</p>
              </div>
            </button>
          </div>
        </div>

        {/* Right: Active Category Checklist */}
        {activeCategory && (
          <div className="lg:col-span-7 p-5 sm:p-6 flex flex-col min-h-[460px]">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <h3 className="font-display text-xl text-[#2E1065]">{activeCategory.name}</h3>
                <p className="text-xs text-[#6B5B8A] mt-0.5">
                  {activeStats.packed} of {activeStats.total} packed
                </p>
              </div>

              {lists.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleDeleteCategory(activeCategory.id)}
                  title="Delete this list"
                  className="p-2 rounded-full border border-[#EDE9FE] hover:border-red-200 hover:bg-red-50 text-[#6B5B8A] hover:text-red-600 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Category progress bar */}
            <div className="flex items-center gap-3 mb-4">
              <span className="text-xs font-semibold text-[#7C3AED] w-9">{activeStats.pct}%</span>
              <div className="flex-1 h-1.5 rounded-full bg-[#EDE9FE] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#5B21B6] via-[#7C3AED] to-[#A78BFA] transition-all duration-300"
                  style={{ width: `${activeStats.pct}%` }}
                />
              </div>
            </div>

            {/* Items list */}
            <div className="flex-1 overflow-y-auto max-h-[420px] pr-1 space-y-1.5">
              {activeCategory.items.length === 0 ? (
                <div className="py-12 text-center text-sm text-[#6B5B8A]">
                  No items yet. Add your first item below.
                </div>
              ) : (
                activeCategory.items.map((item) => (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border transition-colors group ${
                      item.packed
                        ? 'bg-[#FAF8FF] border-[#EDE9FE]'
                        : 'bg-white border-[#F3F0FF] hover:border-[#DDD6FE]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleItem(item.id)}
                      className="flex items-center gap-3 flex-1 text-left cursor-pointer min-w-0"
                    >
                      <span
                        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                          item.packed
                            ? 'bg-[#7C3AED] border-[#7C3AED] text-white'
                            : 'border-[#C4B5FD] bg-white'
                        }`}
                      >
                        {item.packed && <Check className="w-3 h-3" />}
                      </span>
                      <span
                        className={`text-sm truncate ${
                          item.packed
                            ? 'line-through text-[#9F8EC4]'
                            : 'text-[#2E1065]'
                        }`}
                      >
                        {item.name}
                      </span>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => adjustQuantity(item.id, -1)}
                        className="w-6 h-6 rounded-full border border-[#EDE9FE] text-xs text-[#6B5B8A] hover:border-[#C4B5FD] hover:text-[#5B21B6] opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                        aria-label="Decrease quantity"
                      >
                        -
                      </button>
                      <button
                        type="button"
                        onClick={() => adjustQuantity(item.id, 1)}
                        title="Click to increase quantity"
                        className="px-2 py-0.5 rounded-full bg-[#F5F3FF] border border-[#DDD6FE] text-[11px] font-medium text-[#5B21B6] cursor-pointer"
                      >
                        {item.quantity}x
                      </button>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="p-1 text-[#9F8EC4] hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                        aria-label="Remove item"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Add Item input */}
            <form onSubmit={handleAddItem} className="mt-4 pt-3 border-t border-[#EDE9FE] flex items-center gap-2">
              <div className="flex-1 flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FAF8FF] border border-[#DDD6FE] focus-within:border-[#7C3AED]">
                <Plus className="w-4 h-4 text-[#7C3AED] shrink-0" />
                <input
                  type="text"
                  value={newItemText}
                  onChange={(e) => setNewItemText(e.target.value)}
                  placeholder="Add item..."
                  className="w-full bg-transparent text-sm text-[#2E1065] placeholder-[#9F8EC4] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={!newItemText.trim()}
                className="px-4 py-2 rounded-xl bg-[#4C1D95] hover:bg-[#6D28D9] text-white text-xs font-medium transition-colors cursor-pointer disabled:opacity-40"
              >
                Add
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Templates & Custom List Modal */}
      {showTemplatesModal && (
        <div className="fixed inset-0 z-50 bg-[#1E1038]/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[85vh] rounded-3xl bg-white border border-[#DDD6FE] shadow-2xl flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EDE9FE] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="px-4 py-1.5 rounded-full bg-[#7C3AED] text-white text-xs font-semibold">
                  Templates
                </span>
                <button
                  type="button"
                  onClick={() => setShowCustomForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F5F3FF] hover:bg-[#EDE9FE] border border-[#DDD6FE] text-xs font-medium text-[#6D28D9] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create custom list</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowTemplatesModal(false)}
                className="p-1.5 rounded-full hover:bg-[#F5F3FF] text-[#6B5B8A] hover:text-[#2E1065] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              {showCustomForm && (
                <form
                  onSubmit={handleCreateCustomList}
                  className="p-4 rounded-2xl bg-[#F5F3FF] border border-[#DDD6FE] flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={customListName}
                    onChange={(e) => setCustomListName(e.target.value)}
                    placeholder="e.g. Snow Trekking, Temple Visit..."
                    autoFocus
                    className="flex-1 bg-white px-3.5 py-2 rounded-xl border border-[#DDD6FE] text-sm text-[#2E1065] placeholder-[#9F8EC4] focus:outline-none focus:border-[#7C3AED]"
                  />
                  <button
                    type="submit"
                    disabled={!customListName.trim()}
                    className="px-4 py-2 rounded-xl bg-[#4C1D95] hover:bg-[#6D28D9] text-white text-xs font-medium cursor-pointer disabled:opacity-40"
                  >
                    Create
                  </button>
                </form>
              )}

              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg text-[#2E1065]">Select categories</h3>
                <span className="text-xs text-[#6B5B8A]">{PACKING_TEMPLATES.length} ready templates</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {PACKING_TEMPLATES.map((tpl) => {
                  const Icon = ICON_MAP[tpl.icon] || Package;
                  const alreadyAdded = lists.some((l) => l.id === tpl.id);
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleSelectTemplate(tpl)}
                      className={`flex items-center justify-between px-4 py-3 rounded-2xl border transition-all cursor-pointer ${
                        alreadyAdded
                          ? 'bg-[#F5F3FF] border-[#C4B5FD]'
                          : 'bg-white border-[#EDE9FE] hover:border-[#A78BFA] hover:bg-[#FAF8FF]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Icon className="w-4 h-4 text-[#6D28D9]" />
                        <span className="text-sm font-medium text-[#2E1065]">{tpl.name}</span>
                      </div>
                      <span className="text-xs font-semibold text-[#7C3AED]">
                        {alreadyAdded ? 'added' : 'select'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
