import React, { useMemo, useState } from "react";
import { ExternalLink, Sparkles } from "lucide-react";

type GiftPick = {
  id: string;
  title: string;
  price: number;
  emoji: string;
  query: string;
  tags: string[];
  variant: "pouch" | "box";
  palette: "lavender" | "coral" | "mint" | "sky" | "amber" | "rose";
  pattern?: "dots" | "hearts" | "stars";
};

const CATALOG: GiftPick[] = [
  {
    id: "choc",
    title: "Dark Chocolate Box",
    price: 299,
    emoji: "🍫",
    query: "artisan dark chocolate gift box",
    tags: ["chocolate", "sweet", "snack", "food", "treat"],
    variant: "box",
    palette: "coral",
    pattern: "hearts",
  },
  {
    id: "candle",
    title: "Scented Soy Candle",
    price: 399,
    emoji: "🕯️",
    query: "scented soy candle aesthetic jar",
    tags: ["candle", "cozy", "aroma", "relax", "home", "room"],
    variant: "pouch",
    palette: "mint",
  },
  {
    id: "mug",
    title: "Ceramic Mug",
    price: 449,
    emoji: "☕",
    query: "aesthetic ceramic coffee mug",
    tags: ["mug", "coffee", "tea", "cup", "drink"],
    variant: "box",
    palette: "lavender",
    pattern: "dots",
  },
  {
    id: "cards",
    title: "Party Card Game",
    price: 499,
    emoji: "🃏",
    query: "fun party card game adults",
    tags: ["game", "cards", "fun", "party", "board"],
    variant: "pouch",
    palette: "rose",
  },
  {
    id: "book",
    title: "Mystery Novel",
    price: 599,
    emoji: "📖",
    query: "bestseller mystery thriller paperback",
    tags: ["book", "novel", "read", "mystery", "fiction", "story"],
    variant: "box",
    palette: "sky",
    pattern: "stars",
  },
  {
    id: "scarf",
    title: "Cozy Knit Scarf",
    price: 699,
    emoji: "🧣",
    query: "soft winter knit scarf unisex",
    tags: ["scarf", "winter", "cozy", "warm", "wear", "clothes"],
    variant: "pouch",
    palette: "amber",
  },
  {
    id: "lamp",
    title: "Warm Desk Lamp",
    price: 799,
    emoji: "💡",
    query: "minimalist warm led desk lamp",
    tags: ["lamp", "light", "desk", "decor", "room"],
    variant: "box",
    palette: "mint",
    pattern: "dots",
  },
  {
    id: "coffee",
    title: "Specialty Coffee",
    price: 899,
    emoji: "🫘",
    query: "specialty arabica coffee beans sampler",
    tags: ["coffee", "espresso", "brew", "roast", "cafe"],
    variant: "pouch",
    palette: "coral",
  },
  {
    id: "tumbler",
    title: "Insulated Tumbler",
    price: 999,
    emoji: "🥤",
    query: "stainless steel insulated travel tumbler",
    tags: ["tumbler", "bottle", "flask", "travel", "gym", "coffee"],
    variant: "box",
    palette: "sky",
    pattern: "dots",
  },
  {
    id: "charger",
    title: "Desk Pad & Charger",
    price: 1199,
    emoji: "⚡",
    query: "wireless charging pad minimalist",
    tags: ["tech", "charger", "gadget", "phone", "desk"],
    variant: "pouch",
    palette: "lavender",
  },
  {
    id: "speaker",
    title: "Mini Speaker",
    price: 1299,
    emoji: "🔊",
    query: "portable mini bluetooth speaker",
    tags: ["music", "speaker", "audio", "tech", "sound"],
    variant: "box",
    palette: "rose",
    pattern: "stars",
  },
  {
    id: "journal",
    title: "Leather Journal Set",
    price: 1499,
    emoji: "📓",
    query: "leather notebook journal gift set",
    tags: ["journal", "notebook", "pen", "write", "stationery", "desk"],
    variant: "pouch",
    palette: "sky",
  },
  {
    id: "throw",
    title: "Soft Fleece Throw",
    price: 1799,
    emoji: "🛋️",
    query: "soft fleece throw blanket",
    tags: ["blanket", "throw", "cozy", "home", "warm"],
    variant: "box",
    palette: "amber",
    pattern: "hearts",
  },
  {
    id: "earbuds",
    title: "Wireless Earbuds",
    price: 2499,
    emoji: "🎧",
    query: "true wireless earbuds",
    tags: ["earbuds", "music", "audio", "tech", "headphones"],
    variant: "pouch",
    palette: "mint",
  },
];

function parseBudgetInr(raw?: string): number {
  if (!raw) return 1500;
  const num = Number(raw.replace(/[^\d.]/g, ""));
  if (!Number.isFinite(num) || num <= 0) return 1500;
  if (/[$€£]/.test(raw) && num < 300) return Math.round(num * 85);
  return Math.round(num);
}

export function GiftPicks({
  budget,
  recipient,
  wish,
}: {
  budget?: string;
  recipient?: string;
  wish?: string;
}) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const limit = useMemo(() => parseBudgetInr(budget), [budget]);
  const wishWords = useMemo(
    () =>
      (wish || "")
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length > 2),
    [wish],
  );

  const picks = useMemo(() => {
    const scored = CATALOG.map((item) => {
      const match = item.tags.some((t) =>
        wishWords.some((w) => t.includes(w) || w.includes(t)),
      );
      const within = item.price <= limit;
      const near = item.price <= limit * 1.2;
      const score = (match ? 100 : 0) + (within ? 40 : near ? 10 : -50);
      return { item, match, score };
    })
      .sort((a, b) => b.score - a.score || b.item.price - a.item.price)
      .slice(0, 6);
    return scored;
  }, [limit, wishWords]);

  return (
    <div className="giftPicker">
      <div className="giftMeta">
        <span>
          {budget ? `Budget ${budget}` : "Curated picks"}
          {recipient ? ` · for ${recipient}` : ""}
        </span>
        <small>Tap a gift to shop</small>
      </div>
      <div className="giftGrid">
        {picks.map(({ item, match }) => {
          const open = activeId === item.id;
          const q = encodeURIComponent(item.query);
          const amazonUrl = `https://www.amazon.in/s?k=${q}`;
          const flipkartUrl = `https://www.flipkart.com/search?q=${q}`;
          return (
            <div
              key={item.id}
              className={`giftTile ${item.variant} pal-${item.palette}${
                item.pattern ? ` pat-${item.pattern}` : ""
              }${open ? " isOpen" : ""}`}
            >
              <button
                type="button"
                className="giftTrigger"
                aria-expanded={open}
                onClick={() => setActiveId(open ? null : item.id)}
              >
                {match && (
                  <span className="giftMatch" title="Matches wishlist">
                    <Sparkles size={10} />
                  </span>
                )}
                {item.variant === "pouch" ? (
                  <div className="pouchVisual" aria-hidden="true">
                    <div className="pouchFlap" />
                    <div className="pouchCard">
                      <span className="pouchEmoji">{item.emoji}</span>
                      <span className="pouchTitle">{item.title}</span>
                    </div>
                    <div className="pouchFront">
                      <span className="giftPrice">₹{item.price}</span>
                    </div>
                  </div>
                ) : (
                  <div className="boxVisual" aria-hidden="true">
                    <div className="ribbonH" />
                    <div className="ribbonV" />
                    <div className="bow">
                      <span />
                      <span />
                      <i />
                    </div>
                    <div className="boxLabel">
                      <span className="boxEmoji">{item.emoji}</span>
                      <span className="boxTitle">{item.title}</span>
                    </div>
                    <span className="giftPrice">₹{item.price}</span>
                  </div>
                )}
              </button>
              {open && (
                <div className="giftStores">
                  <a href={amazonUrl} target="_blank" rel="noopener noreferrer">
                    Amazon <ExternalLink size={11} />
                  </a>
                  <a
                    href={flipkartUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Flipkart <ExternalLink size={11} />
                  </a>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
