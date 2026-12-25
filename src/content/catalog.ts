import type { ProductStatus } from "../db/schema";

export const CATEGORIES = [
  { slug: "fragrances", name: "Fragrance", description: "Designer and niche perfumery, chosen one bottle at a time.", requiresSize: true },
  { slug: "accessories", name: "Accessories", description: "Knitwear and small pieces for every day.", requiresSize: false },
];

type SeedProduct = {
  slug: string;
  brand: string;
  name: string;
  category: string;
  description: string;
  information?: string;
  priceCents: number | null;
  status: ProductStatus;
  size?: string;
  color?: string;
  groupKey?: string;
  featured?: boolean;
  newArrival?: boolean;
  exclusive?: boolean;
  image: string;
  imageCount: number;
  imageAlt: string;
};

const BEANIE_INFO = "The exact model and fit are being confirmed and will be added here.";

// Stock counts, sizes, authenticity and condition are deliberately left empty unless the
// owner supplied them. They are filled in from the admin dashboard.
export const PRODUCTS: SeedProduct[] = [
  {
    slug: "xerjoff-naxos",
    brand: "Xerjoff",
    name: "Naxos Eau de Parfum",
    category: "fragrances",
    description:
      "Discover Xerjoff Naxos, an iconic fragrance from the prestigious Xerjoff collection. A sophisticated composition featuring warm, aromatic, and refined notes. A statement fragrance for those who appreciate exceptional perfumery.",
    priceCents: 25000,
    status: "in_stock",
    size: "100 ml",
    featured: true,
    newArrival: true,
    image: "naxos",
    imageCount: 2,
    imageAlt: "clear rectangular glass bottle of pale gold fragrance with a brushed silver cap",
  },
  {
    slug: "maison-francis-kurkdjian-baccarat-rouge-540",
    brand: "Maison Francis Kurkdjian",
    name: "Baccarat Rouge 540 Eau de Parfum",
    category: "fragrances",
    description:
      "Experience Baccarat Rouge 540 Eau de Parfum, one of the most recognizable creations in modern luxury perfumery. An elegant fragrance celebrated for its distinctive character and sophisticated composition.",
    priceCents: 25000,
    status: "in_stock",
    featured: true,
    newArrival: true,
    image: "br540",
    imageCount: 2,
    imageAlt: "round clear glass bottle with a thick base and a polished silver cap",
  },
  {
    slug: "arcteryx-beanie-black",
    brand: "Arc'teryx",
    name: "Arc'teryx Beanie – Black",
    category: "accessories",
    description: "A ribbed knit beanie with a turned cuff, in black.",
    information: BEANIE_INFO,
    priceCents: 5000,
    status: "in_stock",
    color: "Black",
    groupKey: "arcteryx-beanie",
    featured: true,
    newArrival: true,
    image: "beanie-black",
    imageCount: 2,
    imageAlt: "black ribbed knit beanie with a turned cuff",
  },
  {
    slug: "arcteryx-beanie-grey",
    brand: "Arc'teryx",
    name: "Arc'teryx Beanie – Grey",
    category: "accessories",
    description: "A ribbed knit beanie with a turned cuff, in grey.",
    information: BEANIE_INFO,
    priceCents: 5000,
    status: "in_stock",
    color: "Grey",
    groupKey: "arcteryx-beanie",
    featured: true,
    newArrival: true,
    image: "beanie-grey",
    imageCount: 2,
    imageAlt: "grey ribbed knit beanie with a turned cuff",
  },
  {
    slug: "arcteryx-beanie-blue",
    brand: "Arc'teryx",
    name: "Arc'teryx Beanie – Blue",
    category: "accessories",
    description: "A ribbed knit beanie with a turned cuff, in blue.",
    information: BEANIE_INFO,
    priceCents: 5000,
    status: "in_stock",
    color: "Blue",
    groupKey: "arcteryx-beanie",
    newArrival: true,
    image: "beanie-blue",
    imageCount: 2,
    imageAlt: "deep blue ribbed knit beanie with a turned cuff",
  },
  ...(
    [
      ["creed-aventus", "Creed", "Aventus Eau de Parfum", "aventus", "black rectangular bottle with a brushed silver cap", true,
        "A fruity chypre with a devoted following. Bright pineapple and blackcurrant up top, smoky birch through the middle, and a base of musk and oakmoss."],
      ["yves-saint-laurent-y-le-parfum", "Yves Saint Laurent", "Y Le Parfum", "y", "tapered smoked-glass bottle with a dark metal cap", false,
        "A deeper reading of Y. Crisp apple and ginger open onto sage and geranium, then settle into cedar and tonka bean."],
      ["tom-ford-oud-wood", "Tom Ford", "Oud Wood", "oudwood", "fluted cylindrical bottle in smoky brown glass with a black cap", true,
        "Oud at its most composed. Rosewood and cardamom lead into smoky agarwood, sandalwood and vetiver, softened by tonka bean and amber."],
      ["maison-francis-kurkdjian-baccarat-rouge-540-extrait", "Maison Francis Kurkdjian", "Baccarat Rouge 540 Extrait de Parfum", "br540x", "low round glass bottle of amber fragrance with a polished silver sphere cap", true,
        "The richer, denser concentration of Baccarat Rouge 540. Saffron and bitter almond over jasmine, cedar and a warm ambergris accord."],
      ["valentino-uomo-born-in-roma", "Valentino", "Uomo Born in Roma", "uomo", "oval smoked-glass bottle with a black cap", false,
        "A modern woody aromatic. Violet leaf and a mineral, salted note meet sage and ginger over smoky vetiver."],
      ["emporio-armani-stronger-with-you-intensely", "Emporio Armani", "Stronger With You Intensely", "stronger", "rounded glass bottle of deep amber fragrance with a black cap", false,
        "Warm and unapologetically sweet. Pink pepper and juniper, a toffee and cinnamon heart, and a lasting base of vanilla, tonka bean and amber."],
      ["versace-eros-eau-de-parfum", "Versace", "Eros Eau de Parfum", "eros", "round graphite metal flask with a polished silver cap", false,
        "Fresh first, then warm. Mint, apple and citrus give way to geranium and ambroxan, with vanilla and cedar underneath."],
      ["parfums-de-marly-layton", "Parfums de Marly", "Layton", "layton", "soft-shouldered porcelain-white bottle with a brushed silver cap", true,
        "An easy signature. Apple, lavender and bergamot open a floral heart of geranium, violet and jasmine, over vanilla, sandalwood and spice."],
      ["dior-sauvage-elixir", "Dior", "Sauvage Elixir", "sauvage", "tapered matte black bottle with a matte black cap", false,
        "Sauvage, concentrated. Grapefruit and warm spice, a bold lavender heart, and a dark base of licorice, sandalwood and patchouli."],
      ["louis-vuitton-imagination", "Louis Vuitton", "Imagination", "imagination", "slim clear glass bottle with a tall polished silver cap", true,
        "Light with real depth. Citron, bergamot and orange over neroli and ginger, resting on black tea, guaiac wood and ambroxan."],
      ["initio-side-effect", "Initio Parfums Privés", "Side Effect", "sideeffect", "hexagonal matte black bottle with a gloss black cap", true,
        "Made for the evening. Rum and cinnamon wrapped around tobacco, vanilla and saffron."],
      ["jean-paul-gaultier-le-male-elixir", "Jean Paul Gaultier", "Le Male Elixir", "lemale", "arched brushed-steel bottle with a small black cap", false,
        "Golden and generous. Lavender and mint melt into vanilla and benzoin, finished with honey, tonka bean and tobacco."],
    ] as const
  ).map(
    ([slug, brand, name, image, alt, exclusive, description]): SeedProduct => ({
      slug,
      brand,
      name,
      category: "fragrances",
      description,
      priceCents: null,
      status: "coming_soon",
      exclusive,
      image,
      imageCount: 1,
      imageAlt: alt,
    }),
  ),
];
