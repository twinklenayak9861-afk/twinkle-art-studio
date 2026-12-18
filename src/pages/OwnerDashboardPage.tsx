import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  FolderKanban,
  HelpCircle,
  ImagePlus,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  MessageSquare,
  Package,
  Plus,
  QrCode,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import {
  buildWhatsAppUrl,
  DEFAULT_SITE_SETTINGS,
  formatInr,
  getCategoryCoverImage,
  INITIAL_PRODUCTS,
  LEGACY_CATEGORY_IDS,
  STUDIO_GENERATED_ASSETS,
} from '../data/studioDefaults';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { parseYouTubeEmbedUrl, uploadStudioImage, uploadStudioVideo } from '../lib/imageUtils';
import type {
  AvailabilityStatus,
  Category,
  ContactMessage,
  CustomOrder,
  FaqItem,
  Order,
  OrderStatus,
  Product,
  ProductVariant,
  Review,
  SiteSettings,
} from '../types/studio';

type AdminTab =
  | 'overview'
  | 'products'
  | 'categories'
  | 'orders'
  | 'reviews'
  | 'content'
  | 'qr';

const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
];

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

function makeValidSlug(input: string, fallbackPrefix = 'artwork'): string {
  const base = slugify(input);
  if (base.length >= 2) return base;
  return `${fallbackPrefix}-${Date.now().toString(36)}`;
}

function extractReadableError(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) {
    try {
      const parsed = JSON.parse(err.message) as { error?: string };
      if (parsed?.error) return parsed.error;
    } catch {
      return err.message;
    }
    return err.message;
  }
  return fallback;
}

export const OwnerDashboardPage: React.FC = () => {
  const {
    authReady,
    firebaseUser,
    isOwner,
    navigate,
    signOut,
    settings,
    categories,
    allProductsForOwner,
    faqs,
    hasFirestoreCatalog,
    publishStarterCatalog,
    syncBrandingAndCategories,
    refreshCatalog,
  } = useStudio();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [orders, setOrders] = useState<Order[]>([]);
  const [customOrders, setCustomOrders] = useState<CustomOrder[]>([]);
  const [allReviews, setAllReviews] = useState<Review[]>([]);
  const [contactMessages, setContactMessages] = useState<ContactMessage[]>([]);
  const [customRefPreviews, setCustomRefPreviews] = useState<Record<string, string>>({});
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [assetGroupFilter, setAssetGroupFilter] = useState<string>('All');
  const [qrFrontPreviewUrl, setQrFrontPreviewUrl] = useState<string | null>(null);
  const [qrBackPreviewUrl, setQrBackPreviewUrl] = useState<string | null>(null);

  const downloadImageFile = async (url: string, filename: string) => {
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objUrl), 1500);
    } catch {
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  };

  const loadCanvasImage = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });

  const drawRoundedRect = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
  ) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };

  const drawFittedText = (
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    maxWidth: number,
    fontSpec: { weight?: string; style?: string; maxPx: number; minPx: number; family: string },
  ) => {
    let px = fontSpec.maxPx;
    const prefix = `${fontSpec.style ? `${fontSpec.style} ` : ''}${fontSpec.weight ? `${fontSpec.weight} ` : ''}`;
    while (px > fontSpec.minPx) {
      ctx.font = `${prefix}${px}px ${fontSpec.family}`;
      if (ctx.measureText(text).width <= maxWidth) break;
      px -= 1;
    }
    ctx.font = `${prefix}${px}px ${fontSpec.family}`;
    ctx.fillText(text, x, y);
  };

  const renderFrontCardDataUrl = async (): Promise<string> => {
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }
    const isLegacyDefaultLogo =
      !settings.logoUrl ||
      settings.logoUrl === '/assets/twinkle-logo.png' ||
      settings.logoUrl === '/assets/aistudio/WhatsApp_Image_2026-12-17_at_00.53.27_cbd0333b.jpeg';
    const [logoImg, qrImg] = await Promise.all([
      loadCanvasImage(isLegacyDefaultLogo ? '/assets/tas-logo-white-gold.svg' : settings.logoUrl),
      loadCanvasImage('/api/qr'),
    ]);

    const W = 1200;
    const H = 1820;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    // Deep Satin Royal Forest Green Background
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#173729');
    grad.addColorStop(0.5, '#214B38');
    grad.addColorStop(1, '#153225');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Double Luxury Gold Border + Corner Diamonds
    ctx.strokeStyle = '#B99A54';
    ctx.lineWidth = 6;
    ctx.strokeRect(32, 32, W - 64, H - 64);
    ctx.lineWidth = 2;
    ctx.strokeRect(48, 48, W - 96, H - 96);

    const corners: Array<[number, number]> = [
      [48, 48],
      [W - 48, 48],
      [48, H - 48],
      [W - 48, H - 48],
    ];
    ctx.fillStyle = '#E6C67C';
    for (const [cx, cy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx, cy - 10);
      ctx.lineTo(cx + 10, cy);
      ctx.lineTo(cx, cy + 10);
      ctx.lineTo(cx - 10, cy);
      ctx.closePath();
      ctx.fill();
    }

    // Studio White & Gold Logo blended directly on Royal Green
    const logoBoxW = 200;
    const logoBoxH = 142;
    const logoBoxY = 66;
    const imgRatio = logoImg.width && logoImg.height ? logoImg.width / logoImg.height : 224 / 164;
    let drawW = logoBoxW;
    let drawH = drawW / imgRatio;
    if (drawH > logoBoxH) {
      drawH = logoBoxH;
      drawW = drawH * imgRatio;
    }
    ctx.drawImage(logoImg, W / 2 - drawW / 2, logoBoxY + logoBoxH / 2 - drawH / 2, drawW, drawH);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#F7F2E8';
    drawFittedText(ctx, settings.businessName.toUpperCase(), W / 2, 260, 1020, {
      weight: 'bold',
      maxPx: 58,
      minPx: 34,
      family: '"Cormorant Garamond", Georgia, serif',
    });

    ctx.fillStyle = '#E6C67C';
    drawFittedText(
      ctx,
      settings.tagline || 'Create • Decorate • Treasure Forever.',
      W / 2,
      302,
      980,
      {
        style: 'italic',
        weight: '600',
        maxPx: 27,
        minPx: 17,
        family: '"Cormorant Garamond", Georgia, serif',
      },
    );
    ctx.fillStyle = '#E9E0D0';
    drawFittedText(ctx, 'ସୃଷ୍ଟି  •  ସଜ୍ଜା  •  ଚିରସ୍ମରଣୀୟ ହାତ ତିଆରି ଉପହାର', W / 2, 336, 980, {
      weight: '600',
      maxPx: 20,
      minPx: 14,
      family: '"Plus Jakarta Sans", system-ui, sans-serif',
    });

    // Heritage Hook (English + Odia directly beneath)
    ctx.fillStyle = '#F7F2E8';
    drawFittedText(ctx, 'AUTHENTIC HANDCRAFTED ODISHA HERITAGE', W / 2, 384, 980, {
      weight: 'bold',
      maxPx: 22,
      minPx: 14,
      family: '"Plus Jakarta Sans", system-ui, sans-serif',
    });
    ctx.fillStyle = '#E6C67C';
    drawFittedText(ctx, 'ଓଡ଼ିଶାର ହାତ ତିଆରି ପରମ୍ପରାଗତ କଳାକୃତି', W / 2, 416, 980, {
      weight: '600',
      maxPx: 21,
      minPx: 14,
      family: '"Plus Jakarta Sans", system-ui, sans-serif',
    });

    // Rounded Cream Jewel QR Card Box
    const cardX = 250;
    const cardY = 442;
    const cardW = W - 500;
    const cardH = 540;
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 26);
    ctx.fillStyle = '#F7F2E8';
    ctx.fill();
    ctx.restore();

    drawRoundedRect(ctx, cardX + 10, cardY + 10, cardW - 20, cardH - 20, 18);
    ctx.strokeStyle = '#B99A54';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Crisp Scannable QR Code
    ctx.drawImage(qrImg, W / 2 - 205, cardY + 28, 410, 410);

    ctx.fillStyle = '#214B38';
    drawFittedText(ctx, 'SCAN TO VIEW ALL DESIGNS & PRICES', W / 2, cardY + 476, cardW - 56, {
      weight: 'bold',
      maxPx: 22,
      minPx: 14,
      family: '"Plus Jakarta Sans", system-ui, sans-serif',
    });
    ctx.fillStyle = '#743638';
    drawFittedText(ctx, 'ସବୁ ଡିଜାଇନ୍, ଭିଡିଓ ଓ ଦାମ୍ ଦେଖିବାକୁ ସ୍କାନ୍ କରନ୍ତୁ', W / 2, cardY + 512, cardW - 56, {
      weight: '600',
      maxPx: 20,
      minPx: 13,
      family: '"Plus Jakarta Sans", system-ui, sans-serif',
    });

    // Product Categories Section on Front Poster
    ctx.fillStyle = '#E6C67C';
    drawFittedText(ctx, 'OUR PRODUCT CATEGORIES', W / 2, 1028, 980, {
      weight: 'bold',
      maxPx: 26,
      minPx: 16,
      family: '"Cormorant Garamond", Georgia, serif',
    });
    ctx.fillStyle = '#F7F2E8';
    drawFittedText(ctx, 'ଆମର ପ୍ରଡକ୍ଟ କ୍ୟାଟେଗୋରୀ ସମୂହ', W / 2, 1058, 980, {
      weight: '600',
      maxPx: 20,
      minPx: 14,
      family: '"Plus Jakarta Sans", system-ui, sans-serif',
    });

    const frontCats: Array<{ en: string; od: string }> = [
      { en: 'Jagannath & Mandala Art', od: 'ଜଗନ୍ନାଥ ଓ ମଣ୍ଡଳା ଆର୍ଟ' },
      { en: 'Wall Decor Mirror & Hanging', od: 'ମିରର୍ ଓ ୱାଲ୍ ହ୍ୟାଙ୍ଗିଙ୍ଗ୍ ଡେକର୍' },
      { en: 'Thakur Sinhasan & Puja Stool', od: 'ଠାକୁର ସିଂହାସନ ଓ ପୂଜା ଚୌକି' },
      { en: 'Odia Manabasa Khatuli', od: 'ଓଡ଼ିଆ ମାଣବସା ଖଟୁଲି' },
      { en: 'Puja Backdrop, Decor & Article', od: 'ପୂଜା ବ୍ୟାକଡ୍ରପ୍ ଓ ପୂଜା ସାମଗ୍ରୀ' },
      { en: 'Wooden Pidha & Diya Stand', od: 'କାଠ ପିଢ଼ା ଓ ଦୀପ ଷ୍ଟାଣ୍ଡ' },
      { en: 'Wedding Kula, Baunsia & Handi', od: 'ବିବାହ କୁଲା, ବାଉଁସିଆ ଓ ମଙ୍ଗନ ହାଣ୍ଡି' },
      { en: 'Custom Gifts, Crochet & Crafts', od: 'କଷ୍ଟମ୍ ଗିଫ୍ଟସ୍, କ୍ରୋଚେଟ୍ ଓ କ୍ରାଫ୍ଟ' },
    ];

    const gridX = 82;
    const gridW = W - 164;
    const gapX = 24;
    const gapY = 16;
    const boxW = (gridW - gapX) / 2;
    const boxH = 98;
    const startY = 1084;

    frontCats.forEach((cat, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const bx = gridX + col * (boxW + gapX);
      const by = startY + row * (boxH + gapY);

      drawRoundedRect(ctx, bx, by, boxW, boxH, 14);
      ctx.fillStyle = 'rgba(247, 242, 232, 0.08)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(185, 154, 84, 0.72)';
      ctx.lineWidth = 2;
      ctx.stroke();

      drawRoundedRect(ctx, bx + 12, by + 18, 5, boxH - 36, 2.5);
      ctx.fillStyle = '#E6C67C';
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#F7F2E8';
      drawFittedText(ctx, cat.en, bx + 28, by + 43, boxW - 44, {
        weight: 'bold',
        maxPx: 22,
        minPx: 14,
        family: '"Plus Jakarta Sans", system-ui, sans-serif',
      });
      ctx.fillStyle = '#E6C67C';
      drawFittedText(ctx, cat.od, bx + 28, by + 76, boxW - 44, {
        weight: '600',
        maxPx: 19,
        minPx: 13,
        family: '"Plus Jakarta Sans", system-ui, sans-serif',
      });
    });

    // Website Pill Badge + Bilingual Contact Footer
    ctx.textAlign = 'center';
    drawRoundedRect(ctx, 240, 1564, W - 480, 62, 31);
    ctx.fillStyle = 'rgba(185, 154, 84, 0.18)';
    ctx.fill();
    ctx.strokeStyle = '#B99A54';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#E6C67C';
    drawFittedText(ctx, 'https://twinkleartstudio78.onrender.com', W / 2, 1604, W - 520, {
      weight: 'bold',
      maxPx: 27,
      minPx: 16,
      family: '"Plus Jakarta Sans", system-ui, sans-serif',
    });

    ctx.fillStyle = '#F7F2E8';
    drawFittedText(
      ctx,
      `WhatsApp & Custom Orders: +${settings.whatsappNumber}  •  ${settings.location || 'Kataka, Odisha'}`,
      W / 2,
      1666,
      1020,
      {
        weight: '600',
        maxPx: 23,
        minPx: 15,
        family: '"Plus Jakarta Sans", system-ui, sans-serif',
      },
    );
    ctx.fillStyle = '#E6C67C';
    drawFittedText(
      ctx,
      'ଅର୍ଡର ଓ କଷ୍ଟମାଇଜ୍ ପାଇଁ WhatsApp କରନ୍ତୁ  •  ସାରା ଭାରତରେ ସୁରକ୍ଷିତ ଡେଲିଭରୀ',
      W / 2,
      1704,
      1020,
      {
        weight: '600',
        maxPx: 21,
        minPx: 14,
        family: '"Plus Jakarta Sans", system-ui, sans-serif',
      },
    );
    ctx.fillStyle = '#E9E0D0';
    drawFittedText(
      ctx,
      `Crafted by ${settings.ownerName}  •  100% Handmade Heritage`,
      W / 2,
      1746,
      1020,
      {
        weight: '500',
        maxPx: 19,
        minPx: 13,
        family: '"Plus Jakarta Sans", system-ui, sans-serif',
      },
    );

    return canvas.toDataURL('image/png');
  };

  const renderBackCardDataUrl = async (): Promise<string> => {
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }
    const [tile1, tile2, tile3, tile4] = await Promise.all([
      loadCanvasImage('/src/assets/images/aesthetic_backside_collage_grid_1797587703674.jpg'),
      loadCanvasImage('/src/assets/images/royal_emerald_sinhasan_1797526430066.jpg'),
      loadCanvasImage('/src/assets/images/royal_mirror_emerald_peacock_1797584797011.jpg'),
      loadCanvasImage('/src/assets/images/royal_wedding_royal_bibaha_combo_v2_1797585300845.jpg'),
    ]);

    const W = 1200;
    const H = 1820;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    // Warm Ivory Silk Base
    ctx.fillStyle = '#F7F2E8';
    ctx.fillRect(0, 0, W, H);

    // Double Luxury Gold Border
    ctx.strokeStyle = '#B99A54';
    ctx.lineWidth = 6;
    ctx.strokeRect(28, 28, W - 56, H - 56);
    ctx.lineWidth = 2;
    ctx.strokeRect(44, 44, W - 88, H - 88);

    // Top Royal Forest Green Header (Every English line paired with Odia right below)
    const headerGrad = ctx.createLinearGradient(44, 44, 44, 246);
    headerGrad.addColorStop(0, '#173729');
    headerGrad.addColorStop(1, '#214B38');
    ctx.fillStyle = headerGrad;
    ctx.fillRect(44, 44, W - 88, 212);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#E6C67C';
    drawFittedText(
      ctx,
      `${settings.businessName.toUpperCase()}  •  COMPLETE HANDMADE CATALOG`,
      W / 2,
      86,
      1020,
      {
        weight: 'bold',
        maxPx: 19,
        minPx: 13,
        family: '"Plus Jakarta Sans", system-ui, sans-serif',
      },
    );
    ctx.fillStyle = '#E9E0D0';
    drawFittedText(ctx, 'ଟୁଇଙ୍କଲ୍ ଆର୍ଟ ଷ୍ଟୁଡିଓ  •  ସମ୍ପୂର୍ଣ୍ଣ ହାତ ତିଆରି କଳା ତାଲିକା', W / 2, 114, 1020, {
      weight: '600',
      maxPx: 17,
      minPx: 12,
      family: '"Plus Jakarta Sans", system-ui, sans-serif',
    });

    ctx.fillStyle = '#F7F2E8';
    drawFittedText(ctx, 'Handcrafted With Devotion, Customised For You', W / 2, 174, 1020, {
      weight: 'bold',
      maxPx: 48,
      minPx: 26,
      family: '"Cormorant Garamond", Georgia, serif',
    });
    ctx.fillStyle = '#E6C67C';
    drawFittedText(ctx, 'ଆପଣଙ୍କ ପସନ୍ଦର ନାମ, ରଙ୍ଗ ଓ ସାଇଜ୍ ହିସାବରେ ହାତ ତିଆରି କଳା', W / 2, 222, 1020, {
      weight: '600',
      maxPx: 22,
      minPx: 14,
      family: '"Plus Jakarta Sans", system-ui, sans-serif',
    });

    // 4 Aesthetic Visual Showcase Cards Row (English + Odia beneath each photo)
    const contentX = 72;
    const contentW = W - 144;
    const tiles: Array<{ img: HTMLImageElement; en: string; od: string }> = [
      { img: tile1, en: 'Studio Heritage Decor', od: 'ଷ୍ଟୁଡିଓ ହେରିଟେଜ୍ ଡେକର୍' },
      { img: tile2, en: 'Sinhasan & Stool', od: 'ସିଂହାସନ ଓ ପୂଜା ଚୌକି' },
      { img: tile3, en: 'Lipan & Mirror Art', od: 'ଲିପାନ୍ ଓ ମିରର୍ ଆର୍ଟ' },
      { img: tile4, en: 'Odia Bibaha Combo', od: 'ବିବାହ କୁଲା ଓ ହାଣ୍ଡି' },
    ];
    const tileGap = 20;
    const tileW = (contentW - tileGap * 3) / 4;
    const tileH = 310;
    const tileY = 282;

    tiles.forEach((tile, idx) => {
      const tx = contentX + idx * (tileW + tileGap);
      ctx.save();
      drawRoundedRect(ctx, tx, tileY, tileW, tileH, 16);
      ctx.clip();
      const photoH = tileH - 68;
      const tScale = Math.max(tileW / tile.img.width, photoH / tile.img.height);
      const tdw = tile.img.width * tScale;
      const tdh = tile.img.height * tScale;
      ctx.drawImage(tile.img, tx + (tileW - tdw) / 2, tileY + (photoH - tdh) / 2, tdw, tdh);
      ctx.fillStyle = '#214B38';
      ctx.fillRect(tx, tileY + photoH, tileW, 68);
      ctx.restore();

      drawRoundedRect(ctx, tx, tileY, tileW, tileH, 16);
      ctx.strokeStyle = '#B99A54';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#F7F2E8';
      drawFittedText(ctx, tile.en, tx + tileW / 2, tileY + tileH - 42, tileW - 18, {
        weight: 'bold',
        maxPx: 17,
        minPx: 12,
        family: '"Plus Jakarta Sans", system-ui, sans-serif',
      });
      ctx.fillStyle = '#E6C67C';
      drawFittedText(ctx, tile.od, tx + tileW / 2, tileY + tileH - 16, tileW - 18, {
        weight: '600',
        maxPx: 15,
        minPx: 11,
        family: '"Plus Jakarta Sans", system-ui, sans-serif',
      });
    });

    // All 17 Storefront Product Categories Heading (English + Odia right below)
    ctx.textAlign = 'center';
    ctx.fillStyle = '#214B38';
    drawFittedText(ctx, 'EXPLORE OUR COMPLETE PRODUCT CATEGORIES', W / 2, 646, 1020, {
      weight: 'bold',
      maxPx: 30,
      minPx: 18,
      family: '"Cormorant Garamond", Georgia, serif',
    });
    ctx.fillStyle = '#743638';
    drawFittedText(ctx, 'ଆମର ସମସ୍ତ ହାତ ତିଆରି ପ୍ରଡକ୍ଟ କ୍ୟାଟେଗୋରୀ', W / 2, 682, 1020, {
      weight: '600',
      maxPx: 21,
      minPx: 14,
      family: '"Plus Jakarta Sans", system-ui, sans-serif',
    });

    // 3 Columns x 6 Rows = 18 Bilingual Category Cards (All 17 Store Categories + Custom Design)
    const allCategoryCards: Array<{ en: string; od: string }> = [
      { en: 'Jagannath Art', od: 'ଜଗନ୍ନାଥ ଆର୍ଟ' },
      { en: 'Mandala Art', od: 'ମଣ୍ଡଳା ଆର୍ଟ' },
      { en: 'Wall Hanging & Decor', od: 'ୱାଲ୍ ହ୍ୟାଙ୍ଗିଙ୍ଗ୍ ଓ ଡେକର୍' },
      { en: 'Wall Decor Mirror', od: 'ୱାଲ୍ ଡେକର୍ ମିରର୍' },
      { en: 'Puja Backdrop', od: 'ପୂଜା ବ୍ୟାକଡ୍ରପ୍' },
      { en: 'Handmade Puja Decor', od: 'ହାତ ତିଆରି ପୂଜା ଡେକର୍' },
      { en: 'Puja Article', od: 'ପୂଜା ସାମଗ୍ରୀ' },
      { en: 'Wooden Pidha', od: 'କାଠ ପିଢ଼ା' },
      { en: 'Diya Stand', od: 'ଦୀପ ଷ୍ଟାଣ୍ଡ' },
      { en: 'Handmade Wooden Decor', od: 'କାଠ ହାତ ତିଆରି ଡେକର୍' },
      { en: 'Thakur Sinhasan', od: 'ଠାକୁର ସିଂହାସନ' },
      { en: 'Wooden Puja Stool', od: 'କାଠ ପୂଜା ଚୌକି' },
      { en: 'Manabasa Khatuli', od: 'ମାଣବସା ଖଟୁଲି' },
      { en: 'Odia Wedding & Bibaha', od: 'ବିବାହ କୁଲା, ବାଉଁସିଆ ଓ ହାଣ୍ଡି' },
      { en: 'Customised Gifts', od: 'କଷ୍ଟମାଇଜ୍ଡ ଗିଫ୍ଟସ୍' },
      { en: 'Crochet Key Rings', od: 'କ୍ରୋଚେଟ୍ କି-ରିଙ୍ଗ୍' },
      { en: 'Other Handmade Crafts', od: 'ଅନ୍ୟାନ୍ୟ ହାତ ତିଆରି କଳା' },
      { en: 'Design Your Own (Custom)', od: 'ଆପଣଙ୍କ ପସନ୍ଦର ଡିଜାଇନ୍' },
    ];

    const colGap = 20;
    const rowGap = 16;
    const catW = (contentW - colGap * 2) / 3;
    const catH = 128;
    const catStartY = 712;

    allCategoryCards.forEach((cat, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const cx = contentX + col * (catW + colGap);
      const cy = catStartY + row * (catH + rowGap);

      drawRoundedRect(ctx, cx, cy, catW, catH, 14);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = 'rgba(185, 154, 84, 0.78)';
      ctx.lineWidth = 2;
      ctx.stroke();

      drawRoundedRect(ctx, cx + 10, cy + 20, 5, catH - 40, 2.5);
      ctx.fillStyle = idx === 13 || idx === 17 ? '#743638' : '#214B38';
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#214B38';
      drawFittedText(ctx, cat.en, cx + 26, cy + 54, catW - 40, {
        weight: 'bold',
        maxPx: 21,
        minPx: 14,
        family: '"Plus Jakarta Sans", system-ui, sans-serif',
      });
      ctx.fillStyle = '#743638';
      drawFittedText(ctx, cat.od, cx + 26, cy + 92, catW - 40, {
        weight: '600',
        maxPx: 19,
        minPx: 13,
        family: '"Plus Jakarta Sans", system-ui, sans-serif',
      });
    });

    // Bottom Royal Green CTA Band (English line + Odia line below)
    ctx.fillStyle = '#214B38';
    ctx.fillRect(44, 1588, W - 88, 188);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#E6C67C';
    drawFittedText(
      ctx,
      '100% HANDMADE IN ODISHA  •  CUSTOM NAME, COLOUR & SIZE  •  PAN-INDIA SHIPPING',
      W / 2,
      1636,
      1040,
      {
        weight: 'bold',
        maxPx: 21,
        minPx: 14,
        family: '"Plus Jakarta Sans", system-ui, sans-serif',
      },
    );
    ctx.fillStyle = '#F7F2E8';
    drawFittedText(
      ctx,
      'ଓଡ଼ିଶାର ୧୦୦% ହାତ ତିଆରି  •  କଷ୍ଟମ୍ ନାମ, ରଙ୍ଗ ଓ ସାଇଜ୍  •  ସାରା ଭାରତରେ ସୁରକ୍ଷିତ ଡେଲିଭରୀ',
      W / 2,
      1672,
      1040,
      {
        weight: '600',
        maxPx: 20,
        minPx: 13,
        family: '"Plus Jakarta Sans", system-ui, sans-serif',
      },
    );

    ctx.fillStyle = '#E6C67C';
    drawFittedText(
      ctx,
      `Scan Front QR or WhatsApp +${settings.whatsappNumber} to Place Your Order`,
      W / 2,
      1718,
      1040,
      {
        weight: 'bold',
        maxPx: 22,
        minPx: 14,
        family: '"Plus Jakarta Sans", system-ui, sans-serif',
      },
    );
    ctx.fillStyle = '#F7F2E8';
    drawFittedText(
      ctx,
      'ଅର୍ଡର କରିବା ପାଇଁ ଆଗ ପଟ QR ସ୍କାନ୍ କରନ୍ତୁ କିମ୍ବା WhatsApp କରନ୍ତୁ',
      W / 2,
      1754,
      1040,
      {
        weight: '600',
        maxPx: 21,
        minPx: 14,
        family: '"Plus Jakarta Sans", system-ui, sans-serif',
      },
    );

    return canvas.toDataURL('image/png');
  };

  useEffect(() => {
    if (activeTab !== 'qr') return;
    let cancelled = false;
    void (async () => {
      try {
        const [frontUrl, backUrl] = await Promise.all([
          renderFrontCardDataUrl(),
          renderBackCardDataUrl(),
        ]);
        if (!cancelled) {
          setQrFrontPreviewUrl(frontUrl);
          setQrBackPreviewUrl(backUrl);
        }
      } catch {
        // Previews will still render cleanly on download button click
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeTab, settings.businessName, settings.tagline, settings.whatsappNumber, settings.ownerName, settings.location, settings.logoUrl]);

  const downloadBrandedQrFrontCard = async () => {
    setBusyAction('qr-card');
    try {
      const url = qrFrontPreviewUrl || (await renderFrontCardDataUrl());
      const a = document.createElement('a');
      a.href = url;
      a.download = 'twinkle-art-studio-qr-template-front.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      notify('Bilingual Royal Green & Gold QR Template Front downloaded!');
    } catch {
      notify('Could not build QR card template. Use PNG QR download instead.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const downloadBrandedBackTemplateCard = async () => {
    setBusyAction('qr-back');
    try {
      const url = qrBackPreviewUrl || (await renderBackCardDataUrl());
      const a = document.createElement('a');
      a.href = url;
      a.download = 'twinkle-art-studio-qr-template-backside.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      notify('Bilingual Aesthetic Backside Card downloaded!');
    } catch {
      notify('Could not build backside template card.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  // Security Gate: Never allow customers or guests into owner dashboard
  useEffect(() => {
    if (!authReady) return;
    if (!firebaseUser) {
      navigate('/owner-login');
    } else if (!isOwner) {
      navigate('/account');
    }
  }, [authReady, firebaseUser, isOwner, navigate]);

  // Live Owner Subscriptions
  useEffect(() => {
    if (!authReady || !isOwner) return;

    const unsubOrders = onSnapshot(
      query(collection(db, 'orders'), limit(150)),
      (snap) => setOrders(snap.docs.map((d) => d.data() as Order)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders'),
    );

    const unsubCustom = onSnapshot(
      query(collection(db, 'customOrders'), limit(150)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as CustomOrder);
        setCustomOrders(list);
        for (const req of list) {
          if (req.referenceImageUrl?.startsWith('/api/media/')) {
            const mediaId = req.referenceImageUrl.replace('/api/media/', '');
            getDoc(doc(db, 'mediaAssets', mediaId))
              .then((mSnap) => {
                if (mSnap.exists()) {
                  const dataUrl = (mSnap.data() as { dataUrl?: string }).dataUrl;
                  if (dataUrl) {
                    setCustomRefPreviews((prev) => ({ ...prev, [req.id]: dataUrl }));
                  }
                }
              })
              .catch(() => {});
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'customOrders'),
    );

    const unsubReviews = onSnapshot(
      query(collection(db, 'reviews'), limit(150)),
      (snap) => setAllReviews(snap.docs.map((d) => d.data() as Review)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'reviews'),
    );

    const unsubMsgs = onSnapshot(
      query(collection(db, 'contactMessages'), limit(150)),
      (snap) => setContactMessages(snap.docs.map((d) => d.data() as ContactMessage)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'contactMessages'),
    );

    return () => {
      unsubOrders();
      unsubCustom();
      unsubReviews();
      unsubMsgs();
    };
  }, [authReady, isOwner]);

  // Product Form State
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showProductForm, setShowProductForm] = useState(false);
  const [prodName, setProdName] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodCategoryId, setProdCategoryId] = useState('jagannath-art');
  const [prodExtraCategoryIds, setProdExtraCategoryIds] = useState<string[]>([]);
  const [prodSubCategory, setProdSubCategory] = useState('');
  const [prodImages, setProdImages] = useState<string[]>([]);
  const [prodVideos, setProdVideos] = useState<string[]>([]);
  const [videoLinkInput, setVideoLinkInput] = useState('');
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [videoUploadProgress, setVideoUploadProgress] = useState(0);
  const [prodVariants, setProdVariants] = useState<ProductVariant[]>([
    { size: '12 Inches', price: 1800 },
  ]);
  const [prodColors, setProdColors] = useState('Custom Colour');
  const [prodAvailability, setProdAvailability] = useState<AvailabilityStatus>('made_to_order');
  const [prodPublished, setProdPublished] = useState(true);
  const [prodFeatured, setProdFeatured] = useState(true);
  const [prodBestSeller, setProdBestSeller] = useState(false);
  const [prodNewArrival, setProdNewArrival] = useState(true);
  const [prodOrder, setProdOrder] = useState(1);
  const [prodPrepDays, setProdPrepDays] = useState(10);
  const [prodSearch, setProdSearch] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [quickCatProductId, setQuickCatProductId] = useState<string | null>(null);
  const [quickCatSelection, setQuickCatSelection] = useState<string[]>([]);

  // Category Form State
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catImageUrl, setCatImageUrl] = useState('');
  const [catSubCategories, setCatSubCategories] = useState('');
  const [catActive, setCatActive] = useState(true);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [uploadingCatCover, setUploadingCatCover] = useState(false);

  // Orders Filter State
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'All' | OrderStatus>('All');
  const [orderSubTab, setOrderSubTab] = useState<'standard' | 'custom'>('standard');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  // Reviews Add Form State
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [revCustomerName, setRevCustomerName] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');
  const [revProductId, setRevProductId] = useState('');
  const [revFeatured, setRevFeatured] = useState(true);

  // Content & SEO Form State
  const [contentDraft, setContentDraft] = useState<SiteSettings>(settings);
  const [faqQ, setFaqQ] = useState('');
  const [faqA, setFaqA] = useState('');
  const [faqActive, setFaqActive] = useState(true);
  const [editingFaqId, setEditingFaqId] = useState<string | null>(null);

  useEffect(() => {
    setContentDraft(settings);
  }, [settings]);

  const notify = (text: string, type: 'success' | 'error' = 'success') => {
    setStatusBanner({ text, type });
    window.setTimeout(() => {
      setStatusBanner((curr) => (curr?.text === text ? null : curr));
    }, type === 'error' ? 9000 : 4500);
  };

  const resetNewProductFields = (nextOrder?: number) => {
    setEditingProduct(null);
    setProdName('');
    setProdDesc('');
    const firstValidCat = categories.find((c) => c.slug !== 'all-products');
    setProdCategoryId(firstValidCat?.id || 'jagannath-art');
    setProdExtraCategoryIds([]);
    setProdSubCategory(firstValidCat?.subCategories?.[0] || '');
    setProdImages([]);
    setProdVideos([]);
    setVideoLinkInput('');
    setVideoUploadProgress(0);
    setProdVariants([{ size: '12 Inches', price: 639 }]);
    setProdColors('Custom Colour');
    setProdAvailability('made_to_order');
    setProdPublished(true);
    setProdFeatured(true);
    setProdBestSeller(false);
    setProdNewArrival(true);
    setProdOrder(nextOrder ?? allProductsForOwner.length + 1);
    setProdPrepDays(settings.preparationDays || 10);
  };

  const openNewProductForm = () => {
    resetNewProductFields();
    setShowProductForm(true);
  };

  const openEditProductForm = (p: Product) => {
    setEditingProduct(p);
    setProdName(p.name);
    setProdDesc(p.description);
    setProdCategoryId(p.categoryId);
    setProdExtraCategoryIds(p.additionalCategoryIds || []);
    const matched = categories.find((c) => c.id === p.categoryId);
    setProdSubCategory(p.subCategory || matched?.subCategories?.[0] || '');
    setProdImages(p.images || []);
    setProdVideos(p.videos || []);
    setVideoLinkInput('');
    setVideoUploadProgress(0);
    setProdVariants(p.variants?.length ? p.variants : [{ size: 'Standard', price: p.basePrice }]);
    setProdColors((p.colorOptions || []).join(', '));
    setProdAvailability(p.availability);
    setProdPublished(p.isPublished);
    setProdFeatured(p.isFeatured);
    setProdBestSeller(p.isBestSeller);
    setProdNewArrival(p.isNewArrival);
    setProdOrder(p.displayOrder);
    setProdPrepDays(p.preparationDays || 10);
    setShowProductForm(true);
  };

  const handleProductPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const remainingSlots = Math.max(0, 8 - prodImages.length);
    const batch = files.slice(0, remainingSlots);
    if (batch.length === 0) {
      notify('Maximum 8 photos per product reached.', 'error');
      e.target.value = '';
      return;
    }

    setUploadingPhoto(true);
    let uploadedCount = 0;
    let lastErr = '';
    try {
      for (const file of batch) {
        try {
          const res = await uploadStudioImage(file, 'product');
          setProdImages((prev) => [...prev, res.url].slice(0, 8));
          uploadedCount += 1;
        } catch (err) {
          lastErr = extractReadableError(err, 'Photo upload failed.');
        }
      }
      if (uploadedCount > 0 && !lastErr) {
        notify(
          uploadedCount === 1
            ? 'Photo uploaded! Click Save Product to publish.'
            : `${uploadedCount} photos uploaded! Click Save Product to publish.`,
        );
      } else if (uploadedCount > 0 && lastErr) {
        notify(`${uploadedCount} photo(s) uploaded, 1 skipped: ${lastErr}`, 'error');
      } else if (lastErr) {
        notify(lastErr, 'error');
      }
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleReplacePhoto = async (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const res = await uploadStudioImage(file, 'product');
      setProdImages((prev) => prev.map((img, i) => (i === index ? res.url : img)));
      notify('Photo replaced.');
    } catch (err) {
      notify(extractReadableError(err, 'Photo replacement failed.'), 'error');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleProductVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (prodVideos.length >= 4) {
      notify('Maximum 4 videos per product reached.', 'error');
      e.target.value = '';
      return;
    }
    setUploadingVideo(true);
    setVideoUploadProgress(0);
    try {
      const res = await uploadStudioVideo(file, (pct) => setVideoUploadProgress(pct));
      setProdVideos((prev) => [...prev, res.url].slice(0, 4));
      notify('Video uploaded! Click Save Product to publish it.');
    } catch (err) {
      notify(extractReadableError(err, 'Video upload failed.'), 'error');
    } finally {
      setUploadingVideo(false);
      setVideoUploadProgress(0);
      e.target.value = '';
    }
  };

  const handleAddVideoLink = () => {
    const cleaned = videoLinkInput.trim();
    if (!cleaned) return;
    if (!/^https?:\/\//i.test(cleaned) && !cleaned.startsWith('/api/video/')) {
      notify('Enter a valid https:// video or YouTube link.', 'error');
      return;
    }
    if (prodVideos.length >= 4) {
      notify('Maximum 4 videos per product reached.', 'error');
      return;
    }
    setProdVideos((prev) => [...prev, cleaned.slice(0, 480)].slice(0, 4));
    setVideoLinkInput('');
    notify('Video link added! Click Save Product to publish.');
  };

  const saveProductInternal = async (addAnotherAfter = false) => {
    const cleanName = prodName.trim().slice(0, 140);
    const cleanDesc = prodDesc.trim().slice(0, 4000);
    if (cleanName.length < 2) {
      notify('Product name must be at least 2 characters.', 'error');
      return;
    }
    if (cleanDesc.length < 5) {
      notify('Description must be at least 5 characters.', 'error');
      return;
    }

    const validVariants = prodVariants
      .filter((v) => v.size.trim() && Number(v.price) >= 0)
      .map((v) => {
        const clean: ProductVariant = {
          size: v.size.trim(),
          price: Number(v.price),
        };
        if (v.discountedPrice && Number(v.discountedPrice) > 0) {
          clean.discountedPrice = Number(v.discountedPrice);
        }
        return clean;
      });

    if (validVariants.length === 0) {
      notify('Add at least one size and price.', 'error');
      return;
    }

    const matchedCat = categories.find((c) => c.id === prodCategoryId);
    const id = editingProduct?.id || `prod_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const slug = makeValidSlug(cleanName, 'artwork');
    const minPrice = Math.min(
      ...validVariants.map((v) =>
        v.discountedPrice && v.discountedPrice > 0 ? v.discountedPrice : v.price,
      ),
    );
    const cleanSub = prodSubCategory.trim().slice(0, 100);
    const parsedColors = prodColors
      .split(',')
      .map((c) => c.trim().slice(0, 60))
      .filter(Boolean)
      .slice(0, 20);

    setBusyAction('save-product');
    try {
      const cleanExtras = prodExtraCategoryIds
        .filter((cid) => cid && cid !== prodCategoryId)
        .slice(0, 15);
      const payload = {
        name: cleanName,
        slug,
        description: cleanDesc,
        categoryId: prodCategoryId,
        categoryName: (matchedCat?.name || 'Handmade Art').slice(0, 80),
        additionalCategoryIds: cleanExtras,
        subCategory: cleanSub,
        images: prodImages.slice(0, 8),
        videos: prodVideos.slice(0, 4),
        variants: validVariants.slice(0, 10),
        colorOptions: parsedColors,
        basePrice: minPrice,
        availability: prodAvailability,
        isPublished: prodPublished,
        isFeatured: prodFeatured,
        isBestSeller: prodBestSeller,
        isNewArrival: prodNewArrival,
        displayOrder: Math.max(1, Number(prodOrder) || 1),
        preparationDays: Math.min(180, Math.max(1, Number(prodPrepDays) || 10)),
        updatedAt: serverTimestamp(),
      };

      if (editingProduct) {
        await updateDoc(doc(db, 'products', id), payload);
        notify(`Updated "${cleanName}" on the live store.`);
      } else {
        await setDoc(doc(db, 'products', id), {
          id,
          ...payload,
          createdAt: serverTimestamp(),
        });
        notify(
          prodImages.length === 0
            ? `Saved "${cleanName}" to live store! Tap Edit anytime to add photos.`
            : `Published "${cleanName}" to the live public store!`,
        );
      }
      await refreshCatalog();
      if (addAnotherAfter && !editingProduct) {
        resetNewProductFields(allProductsForOwner.length + 2);
      } else {
        setShowProductForm(false);
      }
    } catch (err) {
      console.error('Save product error:', err);
      notify(`Could not save product: ${extractReadableError(err, 'Permission or network error.')}`, 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveProductInternal(false);
  };

  const handleDeleteProduct = async (product: Product) => {
    setBusyAction(product.id);
    try {
      await deleteDoc(doc(db, 'products', product.id));
      await refreshCatalog();
      notify(`Deleted "${product.name}".`);
    } catch (err) {
      console.error('Delete product error:', err);
      notify(`Could not delete product: ${extractReadableError(err, 'Delete failed.')}`, 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleProductField = async (
    product: Product,
    field: 'isPublished' | 'isFeatured' | 'isBestSeller' | 'isNewArrival' | 'availability',
    value: boolean | AvailabilityStatus,
  ) => {
    try {
      await updateDoc(doc(db, 'products', product.id), {
        [field]: value,
        updatedAt: serverTimestamp(),
      });
      await refreshCatalog();
      notify('Product status updated.');
    } catch (err) {
      console.error('Toggle product field error:', err);
      notify(`Update failed: ${extractReadableError(err, 'Permission error.')}`, 'error');
    }
  };

  const handleMoveProductOrder = async (product: Product, delta: number) => {
    const newOrder = Math.max(1, product.displayOrder + delta);
    try {
      await updateDoc(doc(db, 'products', product.id), {
        displayOrder: newOrder,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.error('Move product order error:', err);
      notify(`Reorder failed: ${extractReadableError(err, 'Permission error.')}`, 'error');
    }
  };

  const handleSaveQuickCategories = async (product: Product) => {
    const cleanExtras = quickCatSelection
      .filter((cid) => cid && cid !== product.categoryId)
      .slice(0, 15);
    setBusyAction(`cats-${product.id}`);
    try {
      await updateDoc(doc(db, 'products', product.id), {
        additionalCategoryIds: cleanExtras,
        updatedAt: serverTimestamp(),
      });
      await refreshCatalog();
      setQuickCatProductId(null);
      notify(`Updated categories for "${product.name}".`);
    } catch (err) {
      console.error('Save quick categories error:', err);
      notify(`Category update failed: ${extractReadableError(err, 'Permission error.')}`, 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCategoryCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCatCover(true);
    try {
      const res = await uploadStudioImage(file, 'branding');
      setCatImageUrl(res.url);
      notify('Category cover photo uploaded! Tap Update / Save Category to apply.');
    } catch (err) {
      notify(extractReadableError(err, 'Category cover upload failed.'), 'error');
    } finally {
      setUploadingCatCover(false);
      e.target.value = '';
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCatName = catName.trim().slice(0, 80);
    if (!cleanCatName) return;
    const id = editingCatId || makeValidSlug(cleanCatName, 'cat');
    const slug = makeValidSlug(cleanCatName, 'cat');
    const existingCat = categories.find((c) => c.id === id);
    const parsedSubs = catSubCategories
      .split(',')
      .map((s) => s.trim().slice(0, 100))
      .filter(Boolean)
      .slice(0, 20);
    const cleanImageUrl = catImageUrl.trim().slice(0, 500);

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'categories', id), {
        id,
        name: cleanCatName,
        slug,
        description: catDesc.trim().slice(0, 500),
        ...(cleanImageUrl ? { imageUrl: cleanImageUrl } : {}),
        ...(parsedSubs.length > 0 ? { subCategories: parsedSubs } : {}),
        displayOrder: existingCat?.displayOrder || categories.length + 1,
        isActive: catActive,
        updatedAt: serverTimestamp(),
      });

      if (editingCatId && existingCat && existingCat.name !== cleanCatName) {
        for (const p of allProductsForOwner) {
          if (p.categoryId === id) {
            batch.update(doc(db, 'products', p.id), {
              categoryName: cleanCatName,
              updatedAt: serverTimestamp(),
            });
          }
        }
      }

      await batch.commit();
      setCatName('');
      setCatDesc('');
      setCatImageUrl('');
      setCatSubCategories('');
      setCatActive(true);
      setEditingCatId(null);
      await refreshCatalog();
      notify('Category updated on live store.');
    } catch (err) {
      console.error('Save category error:', err);
      notify(`Could not save category: ${extractReadableError(err, 'Permission error.')}`, 'error');
    }
  };

  const handleToggleCategoryActive = async (cat: Category) => {
    try {
      await updateDoc(doc(db, 'categories', cat.id), {
        isActive: !cat.isActive,
        updatedAt: serverTimestamp(),
      });
      await refreshCatalog();
      notify(`Category "${cat.name}" is now ${!cat.isActive ? 'visible' : 'hidden'} on storefront.`);
    } catch (err) {
      notify(`Category update failed: ${extractReadableError(err, 'Permission error.')}`, 'error');
    }
  };

  const handleDeleteCategory = async (cat: Category) => {
    try {
      await deleteDoc(doc(db, 'categories', cat.id));
      await refreshCatalog();
      notify(`Deleted category "${cat.name}".`);
    } catch (err) {
      notify(`Could not delete category: ${extractReadableError(err, 'Permission error.')}`, 'error');
    }
  };

  const handleUpdateOrderStatus = async (
    colName: 'orders' | 'customOrders',
    id: string,
    status: OrderStatus,
  ) => {
    try {
      await updateDoc(doc(db, colName, id), {
        status,
        updatedAt: serverTimestamp(),
      });
      notify(`Status updated to ${status}.`);
    } catch (err) {
      notify(`Could not update status: ${extractReadableError(err, 'Permission error.')}`, 'error');
    }
  };

  const handleSaveOrderNote = async (colName: 'orders' | 'customOrders', id: string) => {
    const note = (noteDrafts[id] ?? '').slice(0, 1000);
    try {
      await updateDoc(doc(db, colName, id), {
        internalNotes: note,
        updatedAt: serverTimestamp(),
      });
      notify('Internal note saved.');
    } catch (err) {
      notify(`Could not save note: ${extractReadableError(err, 'Permission error.')}`, 'error');
    }
  };

  const handleReviewAction = async (
    rev: Review,
    status: Review['status'],
    isFeatured = rev.isFeatured,
  ) => {
    try {
      await updateDoc(doc(db, 'reviews', rev.id), {
        status,
        isFeatured,
        updatedAt: serverTimestamp(),
      });
      await refreshCatalog();
      notify(`Review marked ${status}.`);
    } catch (err) {
      notify(`Could not update review: ${extractReadableError(err, 'Permission error.')}`, 'error');
    }
  };

  const handleSaveSiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction('save-settings');
    try {
      await setDoc(doc(db, 'siteSettings', 'studio'), {
        ...contentDraft,
        preparationDays: Number(contentDraft.preparationDays) || 10,
        updatedAt: serverTimestamp(),
      });
      await refreshCatalog();
      notify('Website content, branding & SEO published live!');
    } catch (err) {
      console.error('Save settings error:', err);
      notify(`Could not save website settings: ${extractReadableError(err, 'Save failed.')}`, 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleUploadBrandingImage = async (
    field: 'heroImageUrl' | 'logoUrl',
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await uploadStudioImage(file, 'branding');
      const nextDraft = { ...contentDraft, [field]: res.url };
      setContentDraft(nextDraft);
      await setDoc(doc(db, 'siteSettings', 'studio'), {
        ...nextDraft,
        preparationDays: Number(nextDraft.preparationDays) || 10,
        updatedAt: serverTimestamp(),
      });
      await refreshCatalog();
      notify('Image uploaded and published live to website!');
    } catch (err) {
      notify(extractReadableError(err, 'Upload failed.'), 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleCreateOwnerReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    const cleanName = revCustomerName.trim().slice(0, 100);
    const cleanComment = revComment.trim().slice(0, 1500);
    if (cleanName.length < 1) {
      notify('Customer name is required.', 'error');
      return;
    }
    if (cleanComment.length < 5) {
      notify('Review comment must be at least 5 characters.', 'error');
      return;
    }
    const id = `rev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const matchedProd = allProductsForOwner.find((p) => p.id === revProductId);

    setBusyAction('save-review');
    try {
      await setDoc(doc(db, 'reviews', id), {
        id,
        userId: firebaseUser.uid,
        customerName: cleanName,
        rating: Math.min(5, Math.max(1, Number(revRating) || 5)),
        comment: cleanComment,
        ...(matchedProd
          ? {
              productId: matchedProd.id,
              productName: matchedProd.name.slice(0, 140),
            }
          : {}),
        status: 'approved',
        isFeatured: revFeatured,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setRevCustomerName('');
      setRevRating(5);
      setRevComment('');
      setRevProductId('');
      setRevFeatured(true);
      setShowReviewForm(false);
      await refreshCatalog();
      notify('Customer review published to public website!');
    } catch (err) {
      notify(`Could not add review: ${extractReadableError(err, 'Permission error.')}`, 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanQ = faqQ.trim().slice(0, 300);
    const cleanA = faqA.trim().slice(0, 2000);
    if (cleanQ.length < 3 || cleanA.length < 3) {
      notify('FAQ question and answer must be at least 3 characters.', 'error');
      return;
    }

    try {
      if (editingFaqId) {
        const existingFaq = faqs.find((f) => f.id === editingFaqId);
        await updateDoc(doc(db, 'faqs', editingFaqId), {
          question: cleanQ,
          answer: cleanA,
          displayOrder: existingFaq?.displayOrder ?? faqs.length + 1,
          isActive: faqActive,
          updatedAt: serverTimestamp(),
        });
        notify('FAQ updated on live website.');
      } else {
        const id = `faq_${Date.now()}`;
        await setDoc(doc(db, 'faqs', id), {
          id,
          question: cleanQ,
          answer: cleanA,
          displayOrder: faqs.length + 1,
          isActive: faqActive,
          updatedAt: serverTimestamp(),
        });
        notify('FAQ added to public website.');
      }
      setFaqQ('');
      setFaqA('');
      setFaqActive(true);
      setEditingFaqId(null);
      await refreshCatalog();
    } catch (err) {
      notify(`Could not save FAQ: ${extractReadableError(err, 'Permission error.')}`, 'error');
    }
  };

  const handleExportBackup = () => {
    const backup = {
      exportedAt: new Date().toISOString(),
      studio: settings.businessName,
      settings,
      categories,
      products: allProductsForOwner,
      orders,
      customOrders,
      reviews: allReviews,
      faqs,
      contactMessages,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `twinkle-art-studio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredOwnerProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    return allProductsForOwner.filter((p) =>
      !q ? true : `${p.name} ${p.categoryName}`.toLowerCase().includes(q),
    );
  }, [allProductsForOwner, prodSearch]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStatusFilter !== 'All' && o.status !== orderStatusFilter) return false;
      if (q) {
        return `${o.orderNumber} ${o.customerName} ${o.customerPhone}`.toLowerCase().includes(q);
      }
      return true;
    });
  }, [orders, orderSearch, orderStatusFilter]);

  const filteredCustomOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return customOrders.filter((o) => {
      if (orderStatusFilter !== 'All' && o.status !== orderStatusFilter) return false;
      if (q) {
        return `${o.requestNumber} ${o.customerName} ${o.whatsappNumber} ${o.artworkType}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
  }, [customOrders, orderSearch, orderStatusFilter]);

  if (!authReady || !isOwner) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-6 text-sm text-[#4A5D52]">
        Verifying private owner permissions...
      </div>
    );
  }

  const pendingOrdersCount = orders.filter((o) => o.status === 'Pending').length;
  const completedOrdersCount = orders.filter((o) => o.status === 'Delivered').length;
  const pendingReviewsCount = allReviews.filter((r) => r.status === 'pending').length;

  const navTabs: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'products', label: 'Products', icon: <Package className="h-4 w-4" /> },
    { id: 'categories', label: 'Categories', icon: <FolderKanban className="h-4 w-4" /> },
    { id: 'orders', label: 'Orders & Custom', icon: <FileText className="h-4 w-4" /> },
    { id: 'reviews', label: 'Reviews & Inbox', icon: <MessageSquare className="h-4 w-4" /> },
    { id: 'content', label: 'Content & SEO', icon: <Settings className="h-4 w-4" /> },
    { id: 'qr', label: 'QR & Google', icon: <QrCode className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#F7F2E8] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-[#214B38] text-[#F7F2E8] border-r border-[#B99A54]/50 shrink-0">
        <div className="p-5 border-b border-[#F7F2E8]/15 space-y-1">
          <div className="flex items-center gap-2 text-[#B99A54] text-xs font-semibold uppercase tracking-wider">
            <ShieldCheck className="h-4 w-4" />
            Owner Dashboard
          </div>
          <p className="font-display text-2xl font-bold">{settings.businessName}</p>
          <p className="text-xs text-[#E9E0D0]/80 truncate">{firebaseUser?.email}</p>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                activeTab === tab.id
                  ? 'bg-[#B99A54] text-[#1A3B2C] font-semibold'
                  : 'text-[#E9E0D0] hover:bg-white/10'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-[#F7F2E8]/15 space-y-2">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="w-full py-2 px-3 bg-white/10 hover:bg-white/15 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            View Public Storefront
          </button>
          <button
            type="button"
            onClick={() => void signOut()}
            className="w-full py-2 px-3 border border-[#E9E0D0]/30 hover:bg-[#743638] rounded-lg text-xs font-medium flex items-center justify-center gap-1.5"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Top Bar + Tab Strip */}
      <div className="lg:hidden bg-[#214B38] text-[#F7F2E8] p-3 space-y-3 sticky top-0 z-30">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-display text-lg font-bold leading-none">Owner Studio</p>
            <p className="text-[11px] text-[#E9E0D0]/80 truncate">{firebaseUser?.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-2.5 py-1.5 bg-white/10 rounded text-xs"
            >
              Store
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="px-2.5 py-1.5 bg-[#743638] rounded text-xs"
            >
              Logout
            </button>
          </div>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {navTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                activeTab === tab.id ? 'bg-[#B99A54] text-[#1A3B2C] font-semibold' : 'bg-white/10'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl space-y-6">
        {statusBanner && (
          <div
            role="status"
            className={`p-3.5 rounded-xl text-[#F7F2E8] text-sm font-medium flex items-center justify-between gap-3 ${
              statusBanner.type === 'error' ? 'bg-[#743638]' : 'bg-[#214B38]'
            }`}
          >
            <span>{statusBanner.text}</span>
            <button type="button" onClick={() => setStatusBanner(null)} aria-label="Dismiss notice">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {(!hasFirestoreCatalog ||
          allProductsForOwner.length === 0 ||
          allProductsForOwner.length < INITIAL_PRODUCTS.length ||
          categories.some((c) => LEGACY_CATEGORY_IDS.includes(c.id)) ||
          categories.some((c) => !c.imageUrl) ||
          categories.some((c) => c.imageUrl?.includes('cat_manabasa_khatuli_1797525351952')) ||
          !categories.some((c) => c.id === 'mirror-art') ||
          !categories.some((c) => c.id === 'puja-article') ||
          !categories.some((c) => c.id === 'crochet-key-rings') ||
          !categories.some((c) => c.id === 'thakur-sinhasan') ||
          !categories.some((c) => c.id === 'wooden-puja-stool') ||
          !categories.some((c) => c.id === 'manabasa-khatuli') ||
          !categories.some((c) => c.id === 'odia-wedding-rituals') ||
          categories.some(
            (c) =>
              c.id === 'odia-wedding-rituals' &&
              c.imageUrl?.includes('WhatsApp_Image_2026-12-18'),
          ) ||
          categories.some(
            (c) =>
              c.id === 'other-handmade-art-crafts' &&
              c.imageUrl?.includes('WhatsApp_Image_2026-12-17_at_21.48.01_05a859d4'),
          ) ||
          settings.location.toLowerCase().includes('cuttack') ||
          settings.logoUrl !== DEFAULT_SITE_SETTINGS.logoUrl) && (
          <div className="bg-white border-2 border-[#B99A54] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-bold text-[#214B38] flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[#B99A54]" />
                {allProductsForOwner.length === 0
                  ? 'Initialise Your Live Database Catalog'
                  : 'Sync Logo, Categories & Added Photos'}
              </h2>
              <p className="text-sm text-[#4A5D52]">
                {allProductsForOwner.length === 0
                  ? 'Publish all analysed creations with poster sizes & prices, your circular studio logo, and royal category covers to Firestore in one tap.'
                  : 'Save the latest Kataka branding, royal category covers, and newly added product poster photos into your live Firestore database.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              {allProductsForOwner.length === 0 ? (
                <button
                  type="button"
                  disabled={busyAction === 'seed'}
                  onClick={async () => {
                    setBusyAction('seed');
                    try {
                      await publishStarterCatalog();
                      notify('Studio logo, categories, and all artworks published!');
                    } catch (err) {
                      notify(
                        `Catalog publish failed: ${extractReadableError(err, 'Permission or network error.')}`,
                        'error',
                      );
                    } finally {
                      setBusyAction(null);
                    }
                  }}
                  className="px-5 py-2.5 bg-[#214B38] text-[#F7F2E8] rounded-xl text-sm font-semibold whitespace-nowrap hover:bg-[#193A2B]"
                >
                  {busyAction === 'seed' ? 'Publishing...' : 'Publish Starter Catalog'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busyAction === 'sync-cats'}
                  onClick={async () => {
                    setBusyAction('sync-cats');
                    try {
                      await syncBrandingAndCategories();
                      notify('Updated logo, categories, and poster photos synced to live store!');
                    } catch (err) {
                      notify(
                        `Sync failed: ${extractReadableError(err, 'Permission or network error.')}`,
                        'error',
                      );
                    } finally {
                      setBusyAction(null);
                    }
                  }}
                  className="px-5 py-2.5 bg-[#214B38] text-[#F7F2E8] rounded-xl text-sm font-semibold whitespace-nowrap hover:bg-[#193A2B]"
                >
                  {busyAction === 'sync-cats' ? 'Syncing...' : 'Sync Everything Live'}
                </button>
              )}
            </div>
          </div>
        )}

        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="font-display text-3xl font-bold text-[#214B38]">
                  Studio Overview
                </h1>
                <p className="text-sm text-[#4A5D52]">
                  Hello {settings.ownerName} — manage all creations, orders, reviews, and website
                  settings here.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportBackup}
                className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-[#B99A54] text-[#214B38] rounded-lg text-xs font-semibold hover:bg-[#E9E0D0]/60"
              >
                <Download className="h-4 w-4" />
                Export JSON Backup
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 tabular-nums">
              {[
                { label: 'Total Products', value: allProductsForOwner.length, tab: 'products' as AdminTab },
                { label: 'Categories', value: categories.length, tab: 'categories' as AdminTab },
                { label: 'Total Orders', value: orders.length, tab: 'orders' as AdminTab },
                { label: 'Pending Orders', value: pendingOrdersCount, tab: 'orders' as AdminTab },
                { label: 'Delivered Orders', value: completedOrdersCount, tab: 'orders' as AdminTab },
                { label: 'Custom Orders', value: customOrders.length, tab: 'orders' as AdminTab },
                { label: 'Enquiries', value: contactMessages.length, tab: 'reviews' as AdminTab },
                {
                  label: 'Reviews (Pending)',
                  value: `${allReviews.length} (${pendingReviewsCount})`,
                  tab: 'reviews' as AdminTab,
                },
              ].map((stat) => (
                <button
                  key={stat.label}
                  type="button"
                  onClick={() => setActiveTab(stat.tab)}
                  className="bg-white border border-[#B99A54]/45 rounded-xl p-4 text-left hover:border-[#214B38] transition-colors"
                >
                  <p className="text-xs text-[#4A5D52]">{stat.label}</p>
                  <p className="font-display text-3xl font-bold text-[#214B38] mt-1">
                    {stat.value}
                  </p>
                </button>
              ))}
            </div>

            {/* Quick Actions */}
            <div className="bg-white border border-[#B99A54]/45 rounded-xl p-5 space-y-3">
              <h2 className="font-display text-xl font-bold text-[#214B38]">Quick Actions</h2>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('products');
                    openNewProductForm();
                  }}
                  className="px-4 py-2 bg-[#214B38] text-[#F7F2E8] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Plus className="h-4 w-4" />
                  Add New Artwork
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('orders')}
                  className="px-4 py-2 bg-[#743638] text-[#F7F2E8] rounded-lg text-xs font-semibold"
                >
                  Manage Orders ({pendingOrdersCount} pending)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('reviews')}
                  className="px-4 py-2 bg-[#F7F2E8] border border-[#B99A54] text-[#214B38] rounded-lg text-xs font-semibold"
                >
                  Moderate Reviews ({pendingReviewsCount} pending)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('content')}
                  className="px-4 py-2 bg-[#F7F2E8] border border-[#B99A54] text-[#214B38] rounded-lg text-xs font-semibold"
                >
                  Edit Banner &amp; About Me
                </button>
                <button
                  type="button"
                  disabled={busyAction === 'sync-cats'}
                  onClick={async () => {
                    setBusyAction('sync-cats');
                    try {
                      await syncBrandingAndCategories();
                      notify('All categories, royal photos & studio details synced live!');
                    } catch (err) {
                      notify(
                        `Sync failed: ${extractReadableError(err, 'Permission or network error.')}`,
                        'error',
                      );
                    } finally {
                      setBusyAction(null);
                    }
                  }}
                  className="px-4 py-2 bg-[#B99A54] text-[#1A3B2C] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#C9AA64] disabled:opacity-60"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {busyAction === 'sync-cats' ? 'Syncing...' : 'Sync Everything Live'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PRODUCTS TAB */}
        {activeTab === 'products' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h1 className="font-display text-3xl font-bold text-[#214B38]">
                Product Management
              </h1>
              <button
                type="button"
                onClick={openNewProductForm}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#214B38] text-[#F7F2E8] rounded-lg text-sm font-semibold self-start"
              >
                <Plus className="h-4 w-4" />
                Add New Product
              </button>
            </div>

            {showProductForm && (
              <form
                onSubmit={handleSaveProduct}
                className="bg-white border-2 border-[#B99A54] rounded-2xl p-5 sm:p-6 space-y-5"
              >
                <div className="flex items-center justify-between border-b border-[#E9E0D0] pb-3">
                  <h2 className="font-display text-2xl font-bold text-[#214B38]">
                    {editingProduct ? `Edit: ${editingProduct.name}` : 'Add New Handmade Product'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowProductForm(false)}
                    className="p-1 text-[#743638]"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#214B38] mb-1">
                      Product Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={prodName}
                      onChange={(e) => setProdName(e.target.value)}
                      placeholder="e.g. Jagannath Dot Mandala Wall Plate"
                      className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#214B38] mb-1">
                      Primary Category *
                    </label>
                    <select
                      value={prodCategoryId}
                      onChange={(e) => {
                        const nextCatId = e.target.value;
                        setProdCategoryId(nextCatId);
                        setProdExtraCategoryIds((prev) => prev.filter((id) => id !== nextCatId));
                        const nextCat = categories.find((c) => c.id === nextCatId);
                        setProdSubCategory(nextCat?.subCategories?.[0] || '');
                      }}
                      className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                    >
                      {categories
                        .filter((c) => c.slug !== 'all-products')
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2 p-3.5 bg-[#F7F2E8]/60 border border-[#B99A54]/45 rounded-xl space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="block text-xs font-semibold text-[#214B38]">
                        Multiple Categories (Also show this product in extra categories)
                      </label>
                      <span className="text-[11px] font-semibold text-[#743638] tabular-nums">
                        Visible in {1 + prodExtraCategoryIds.filter((id) => id !== prodCategoryId).length}{' '}
                        {1 + prodExtraCategoryIds.filter((id) => id !== prodCategoryId).length === 1
                          ? 'category'
                          : 'categories'}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {categories
                        .filter((c) => c.slug !== 'all-products' && c.id !== prodCategoryId)
                        .map((c) => {
                          const checked = prodExtraCategoryIds.includes(c.id);
                          return (
                            <label
                              key={c.id}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                                checked
                                  ? 'bg-[#214B38] text-[#F7F2E8] border-[#214B38] font-medium'
                                  : 'bg-white text-[#214B38] border-[#B99A54]/45 hover:border-[#214B38]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) =>
                                  setProdExtraCategoryIds((prev) =>
                                    e.target.checked
                                      ? [...prev, c.id]
                                      : prev.filter((id) => id !== c.id),
                                  )
                                }
                                className="sr-only"
                              />
                              {checked && <Check className="h-3.5 w-3.5 shrink-0 text-[#B99A54]" />}
                              <span>{c.name}</span>
                            </label>
                          );
                        })}
                    </div>
                  </div>
                  {(categories.find((c) => c.id === prodCategoryId)?.subCategories?.length || 0) >
                    0 && (
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-[#214B38] mb-1">
                        Sub-Category / Style
                      </label>
                      <select
                        value={prodSubCategory}
                        onChange={(e) => setProdSubCategory(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                      >
                        {(categories.find((c) => c.id === prodCategoryId)?.subCategories || []).map(
                          (sub) => (
                            <option key={sub} value={sub}>
                              {sub}
                            </option>
                          ),
                        )}
                      </select>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Description *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={prodDesc}
                    onChange={(e) => setProdDesc(e.target.value)}
                    placeholder="Materials, colours, craftsmanship, hanging hook details..."
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>

                {/* Multiple Photos Upload / Replace / Delete */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-[#214B38]">
                    Product Photos (Upload 1–8 photos directly from Phone or Computer)
                  </label>
                  <div className="flex flex-wrap gap-3 items-center">
                    {prodImages.map((imgUrl, idx) => (
                      <div
                        key={`${imgUrl}-${idx}`}
                        className="relative w-24 h-24 rounded-lg overflow-hidden border border-[#B99A54]"
                      >
                        <img
                          src={imgUrl}
                          alt={`Product ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        {idx === 0 ? (
                          <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-[#214B38]/90 text-[#F7F2E8] text-[9px] font-semibold">
                            Main
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setProdImages((prev) => [
                                prev[idx],
                                ...prev.filter((_, i) => i !== idx),
                              ])
                            }
                            className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/70 text-[#F7F2E8] text-[9px] hover:bg-[#214B38]"
                          >
                            Set Main
                          </button>
                        )}
                        <div className="absolute inset-x-0 bottom-0 bg-black/65 text-white text-[10px] flex justify-around py-1">
                          <label className="cursor-pointer hover:text-[#B99A54]">
                            Replace
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => void handleReplacePhoto(idx, e)}
                              className="hidden"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setProdImages((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-red-300"
                          >
                            Del
                          </button>
                        </div>
                      </div>
                    ))}

                    {prodImages.length < 8 && (
                      <label className="w-24 h-24 rounded-lg border-2 border-dashed border-[#B99A54] bg-[#F7F2E8] flex flex-col items-center justify-center text-xs text-[#214B38] cursor-pointer hover:bg-[#E9E0D0]">
                        <ImagePlus className="h-5 w-5 text-[#743638] mb-1" />
                        <span>{uploadingPhoto ? 'Saving...' : 'Add Photo'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          disabled={uploadingPhoto}
                          onChange={(e) => void handleProductPhotoUpload(e)}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>
                </div>

                {/* Product Videos Upload or Link */}
                <div className="space-y-2.5 p-3.5 bg-[#F7F2E8]/60 border border-[#B99A54]/45 rounded-xl">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-[#214B38]">
                      Product Videos (Upload MP4/MOV/WebM up to 15 MB or Paste YouTube / Video Link — max 4)
                    </label>
                    <span className="text-[11px] font-semibold text-[#743638] tabular-nums">
                      {prodVideos.length} / 4 videos
                    </span>
                  </div>

                  {prodVideos.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {prodVideos.map((vidUrl, idx) => {
                        const ytEmbed = parseYouTubeEmbedUrl(vidUrl);
                        return (
                          <div
                            key={`${vidUrl}-${idx}`}
                            className="bg-white border border-[#B99A54]/50 rounded-lg p-2 space-y-2"
                          >
                            {ytEmbed ? (
                              <div className="aspect-video rounded overflow-hidden bg-black">
                                <iframe
                                  src={ytEmbed}
                                  title={`Preview video ${idx + 1}`}
                                  className="w-full h-full"
                                  allowFullScreen
                                />
                              </div>
                            ) : (
                              <video
                                src={vidUrl}
                                controls
                                preload="metadata"
                                className="w-full max-h-40 rounded bg-black"
                              />
                            )}
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="text-[#4A5D52] truncate">Video {idx + 1}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setProdVideos((prev) => prev.filter((_, i) => i !== idx))
                                }
                                className="text-[#743638] font-semibold hover:underline shrink-0"
                              >
                                Remove Video
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {prodVideos.length < 4 && (
                    <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                      <label className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border-2 border-dashed border-[#B99A54] bg-white text-xs font-semibold text-[#214B38] cursor-pointer hover:bg-[#E9E0D0] shrink-0">
                        <Video className="h-4 w-4 text-[#743638]" />
                        <span>
                          {uploadingVideo
                            ? `Uploading Video ${videoUploadProgress}%...`
                            : 'Upload Video from Phone / PC'}
                        </span>
                        <input
                          type="file"
                          accept="video/mp4,video/webm,video/quicktime,video/*"
                          disabled={uploadingVideo}
                          onChange={(e) => void handleProductVideoUpload(e)}
                          className="hidden"
                        />
                      </label>

                      <div className="flex-1 flex gap-2">
                        <input
                          type="url"
                          value={videoLinkInput}
                          onChange={(e) => setVideoLinkInput(e.target.value)}
                          placeholder="Or paste YouTube / Shorts / Video link..."
                          className="flex-1 px-3 py-2 text-xs bg-white border border-[#B99A54]/50 rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={handleAddVideoLink}
                          className="px-3 py-2 bg-[#214B38] text-[#F7F2E8] rounded-lg text-xs font-semibold whitespace-nowrap"
                        >
                          + Add Link
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Sizes & Prices */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-[#214B38]">
                      Sizes &amp; Prices (INR) *
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setProdVariants((prev) => [...prev, { size: '', price: 1500 }])
                      }
                      className="text-xs font-semibold text-[#743638] hover:underline"
                    >
                      + Add Size Variant
                    </button>
                  </div>
                  <div className="space-y-2">
                    {prodVariants.map((v, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                        <input
                          type="text"
                          required
                          value={v.size}
                          onChange={(e) =>
                            setProdVariants((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, size: e.target.value } : item,
                              ),
                            )
                          }
                          placeholder="Size (e.g. 12 Inches)"
                          className="col-span-5 px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                        />
                        <input
                          type="number"
                          required
                          min={0}
                          value={v.price}
                          onChange={(e) =>
                            setProdVariants((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, price: Number(e.target.value) } : item,
                              ),
                            )
                          }
                          placeholder="Price ₹"
                          className="col-span-3 px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg tabular-nums"
                        />
                        <input
                          type="number"
                          min={0}
                          value={v.discountedPrice || ''}
                          onChange={(e) =>
                            setProdVariants((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? {
                                      ...item,
                                      discountedPrice: e.target.value
                                        ? Number(e.target.value)
                                        : undefined,
                                    }
                                  : item,
                              ),
                            )
                          }
                          placeholder="Sale ₹ (opt)"
                          className="col-span-3 px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg tabular-nums"
                        />
                        {prodVariants.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setProdVariants((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="col-span-1 text-[#743638] p-1"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Colour Options */}
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Colour Options (comma-separated, optional — customers can choose before ordering)
                  </label>
                  <input
                    type="text"
                    value={prodColors}
                    onChange={(e) => setProdColors(e.target.value)}
                    placeholder="e.g. Red, Yellow, Pastel Pink, Sky Blue, Mint Green, Custom Colour"
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#214B38] mb-1">
                      Availability
                    </label>
                    <select
                      value={prodAvailability}
                      onChange={(e) => setProdAvailability(e.target.value as AvailabilityStatus)}
                      className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                    >
                      <option value="in_stock">Ready to Dispatch</option>
                      <option value="made_to_order">Made to Order</option>
                      <option value="sold_out">Sold Out</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#214B38] mb-1">
                      Prep Time (Days)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={180}
                      value={prodPrepDays}
                      onChange={(e) => setProdPrepDays(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#214B38] mb-1">
                      Display Order
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={prodOrder}
                      onChange={(e) => setProdOrder(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg tabular-nums"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-5 text-sm text-[#214B38]">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prodPublished}
                      onChange={(e) => setProdPublished(e.target.checked)}
                    />
                    Published (Visible on Store)
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prodFeatured}
                      onChange={(e) => setProdFeatured(e.target.checked)}
                    />
                    Featured
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prodBestSeller}
                      onChange={(e) => setProdBestSeller(e.target.checked)}
                    />
                    Best Seller
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prodNewArrival}
                      onChange={(e) => setProdNewArrival(e.target.checked)}
                    />
                    New Arrival
                  </label>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="submit"
                    disabled={busyAction === 'save-product' || uploadingPhoto}
                    className="px-6 py-2.5 bg-[#214B38] text-[#F7F2E8] rounded-lg text-sm font-semibold hover:bg-[#193A2B] disabled:opacity-60"
                  >
                    {busyAction === 'save-product' ? 'Saving...' : 'Save Product'}
                  </button>
                  {!editingProduct && (
                    <button
                      type="button"
                      disabled={busyAction === 'save-product' || uploadingPhoto}
                      onClick={() => void saveProductInternal(true)}
                      className="px-5 py-2.5 bg-[#743638] text-[#F7F2E8] rounded-lg text-sm font-semibold hover:bg-[#5E2A2C] disabled:opacity-60"
                    >
                      Save &amp; Add Another
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowProductForm(false)}
                    className="px-4 py-2.5 border border-[#B99A54] text-[#214B38] rounded-lg text-sm"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            <div className="relative max-w-md">
              <Search className="h-4 w-4 text-[#4A5D52] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={prodSearch}
                onChange={(e) => setProdSearch(e.target.value)}
                placeholder="Filter your products..."
                className="w-full pl-9 pr-4 py-2 text-sm bg-white border border-[#B99A54]/50 rounded-lg"
              />
            </div>

            <div className="space-y-3">
              {filteredOwnerProducts.map((p) => (
                <React.Fragment key={p.id}>
                <div
                  className="bg-white border border-[#B99A54]/45 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5">
                    {p.images[0] ? (
                      <img
                        src={p.images[0]}
                        alt={p.name}
                        className="w-16 h-16 rounded-lg object-cover border border-[#E9E0D0] shrink-0"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-lg bg-[#F7F2E8] border border-dashed border-[#B99A54] flex items-center justify-center text-[10px] text-center text-[#743638] font-semibold px-1 shrink-0">
                        No Photo
                      </div>
                    )}
                    <div>
                      <p className="font-display text-lg font-bold text-[#214B38]">{p.name}</p>
                      <p className="text-xs text-[#4A5D52] tabular-nums">
                        {p.categoryName}
                        {p.additionalCategoryIds && p.additionalCategoryIds.length > 0
                          ? ` + ${p.additionalCategoryIds
                              .map((cid) => categories.find((c) => c.id === cid)?.name)
                              .filter(Boolean)
                              .join(', ')}`
                          : ''}
                        {p.subCategory ? ` (${p.subCategory})` : ''} · From {formatInr(p.basePrice)} · Order #{p.displayOrder}
                      </p>
                      <p className="text-xs text-[#743638] mt-0.5">
                        {p.isPublished ? 'Active' : 'Hidden Draft'} ·{' '}
                        {p.availability === 'sold_out'
                          ? 'Sold Out'
                          : p.availability === 'made_to_order'
                            ? 'Made to Order'
                            : 'In Stock'}
                        {p.colorOptions && p.colorOptions.length > 0
                          ? ` · Colours: ${p.colorOptions.slice(0, 3).join(', ')}${p.colorOptions.length > 3 ? '...' : ''}`
                          : ''}
                        {p.videos && p.videos.length > 0 ? ` · ${p.videos.length} Video(s)` : ''}
                        {p.images.length === 0 ? ' · Tap Edit to add real photo' : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleMoveProductOrder(p, -1)}
                      aria-label="Move up"
                      className="p-1.5 border border-[#B99A54]/45 rounded hover:bg-[#F7F2E8]"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleMoveProductOrder(p, 1)}
                      aria-label="Move down"
                      className="p-1.5 border border-[#B99A54]/45 rounded hover:bg-[#F7F2E8]"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleToggleProductField(p, 'isFeatured', !p.isFeatured)
                      }
                      className={`px-2 py-1.5 text-[11px] rounded border ${
                        p.isFeatured
                          ? 'bg-[#B99A54] text-[#1A3B2C] border-[#B99A54] font-semibold'
                          : 'border-[#B99A54]/45 text-[#4A5D52] hover:bg-[#F7F2E8]'
                      }`}
                    >
                      Featured
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleToggleProductField(p, 'isBestSeller', !p.isBestSeller)
                      }
                      className={`px-2 py-1.5 text-[11px] rounded border ${
                        p.isBestSeller
                          ? 'bg-[#743638] text-[#F7F2E8] border-[#743638] font-semibold'
                          : 'border-[#B99A54]/45 text-[#4A5D52] hover:bg-[#F7F2E8]'
                      }`}
                    >
                      Best Seller
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleToggleProductField(p, 'isNewArrival', !p.isNewArrival)
                      }
                      className={`px-2 py-1.5 text-[11px] rounded border ${
                        p.isNewArrival
                          ? 'bg-[#214B38] text-[#F7F2E8] border-[#214B38] font-semibold'
                          : 'border-[#B99A54]/45 text-[#4A5D52] hover:bg-[#F7F2E8]'
                      }`}
                    >
                      New
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleToggleProductField(p, 'isPublished', !p.isPublished)
                      }
                      className="px-2.5 py-1.5 text-xs border border-[#B99A54]/50 rounded hover:bg-[#F7F2E8] inline-flex items-center gap-1"
                    >
                      {p.isPublished ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      {p.isPublished ? 'Hide' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleToggleProductField(
                          p,
                          'availability',
                          p.availability === 'sold_out' ? 'made_to_order' : 'sold_out',
                        )
                      }
                      className="px-2.5 py-1.5 text-xs border border-[#B99A54]/50 rounded hover:bg-[#F7F2E8]"
                    >
                      {p.availability === 'sold_out' ? 'Mark Available' : 'Mark Sold Out'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (quickCatProductId === p.id) {
                          setQuickCatProductId(null);
                        } else {
                          setQuickCatProductId(p.id);
                          setQuickCatSelection(p.additionalCategoryIds || []);
                        }
                      }}
                      className={`px-2.5 py-1.5 text-xs border rounded transition-colors ${
                        quickCatProductId === p.id
                          ? 'bg-[#743638] text-[#F7F2E8] border-[#743638] font-semibold'
                          : 'border-[#B99A54]/50 text-[#214B38] hover:bg-[#F7F2E8]'
                      }`}
                    >
                      Categories ({1 + (p.additionalCategoryIds?.length || 0)})
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditProductForm(p)}
                      className="px-3 py-1.5 text-xs font-semibold bg-[#214B38] text-[#F7F2E8] rounded"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteProduct(p)}
                      className="p-1.5 text-[#743638] border border-[#743638]/30 rounded hover:bg-[#743638]/10"
                      aria-label={`Delete ${p.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {quickCatProductId === p.id && (
                  <div className="bg-[#F7F2E8] border border-[#B99A54] rounded-xl p-4 space-y-3 -mt-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#214B38]">
                        Primary: <span className="text-[#743638]">{p.categoryName}</span> · Tick additional categories where this item should also appear:
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyAction === `cats-${p.id}`}
                          onClick={() => void handleSaveQuickCategories(p)}
                          className="px-3 py-1.5 bg-[#214B38] text-[#F7F2E8] rounded-lg text-xs font-semibold hover:bg-[#193A2B] disabled:opacity-60"
                        >
                          {busyAction === `cats-${p.id}` ? 'Saving...' : 'Save Categories'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setQuickCatProductId(null)}
                          className="px-2.5 py-1.5 text-xs text-[#4A5D52] border border-[#B99A54]/50 rounded-lg bg-white"
                        >
                          Close
                        </button>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {categories
                        .filter((c) => c.slug !== 'all-products' && c.id !== p.categoryId)
                        .map((c) => {
                          const checked = quickCatSelection.includes(c.id);
                          return (
                            <label
                              key={c.id}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                                checked
                                  ? 'bg-[#214B38] text-[#F7F2E8] border-[#214B38] font-medium'
                                  : 'bg-white text-[#214B38] border-[#B99A54]/45 hover:border-[#214B38]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) =>
                                  setQuickCatSelection((prev) =>
                                    e.target.checked
                                      ? [...prev, c.id]
                                      : prev.filter((id) => id !== c.id),
                                  )
                                }
                                className="sr-only"
                              />
                              {checked && <Check className="h-3.5 w-3.5 shrink-0 text-[#B99A54]" />}
                              <span>{c.name}</span>
                            </label>
                          );
                        })}
                    </div>
                  </div>
                )}
              </React.Fragment>
              ))}
            </div>
          </div>
        )}

        {/* CATEGORIES TAB */}
        {activeTab === 'categories' && (
          <div className="space-y-6">
            <h1 className="font-display text-3xl font-bold text-[#214B38]">
              Category Management
            </h1>

            <form
              onSubmit={handleSaveCategory}
              className="bg-white border border-[#B99A54]/45 rounded-xl p-5 space-y-3 max-w-xl"
            >
              <h2 className="font-display text-xl font-bold text-[#214B38]">
                {editingCatId ? 'Edit Category' : 'Add New Category'}
              </h2>
              <input
                type="text"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Category Name (e.g. Pattachitra Art)"
                className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
              />
              <input
                type="text"
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                placeholder="Short category description (optional)"
                className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
              />
              <input
                type="text"
                value={catSubCategories}
                onChange={(e) => setCatSubCategories(e.target.value)}
                placeholder="Sub-categories separated by comma (e.g. Jagannath Art, Navdurga Art)"
                className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
              />
              <div className="p-3 bg-[#F7F2E8]/60 border border-[#B99A54]/45 rounded-lg flex flex-wrap items-center gap-3">
                {catImageUrl ? (
                  <img
                    src={catImageUrl}
                    alt="Category cover preview"
                    className="w-14 h-14 rounded-lg object-cover border border-[#B99A54] shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-lg bg-white border border-dashed border-[#B99A54] flex items-center justify-center text-[10px] text-center text-[#743638] px-1 shrink-0">
                    Royal Cover
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#B99A54] rounded text-xs font-medium text-[#214B38] cursor-pointer">
                    <ImagePlus className="h-3.5 w-3.5" />
                    {uploadingCatCover ? 'Uploading...' : 'Upload Category Cover'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleCategoryCoverUpload(e)}
                      className="hidden"
                    />
                  </label>
                  {catImageUrl && (
                    <button
                      type="button"
                      onClick={() => setCatImageUrl('')}
                      className="px-2.5 py-1.5 text-xs text-[#743638] border border-[#743638]/40 rounded"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#214B38] cursor-pointer">
                <input
                  type="checkbox"
                  checked={catActive}
                  onChange={(e) => setCatActive(e.target.checked)}
                />
                Visible on public website
              </label>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#214B38] text-[#F7F2E8] rounded-lg text-xs font-semibold"
                >
                  {editingCatId ? 'Update Category' : 'Save Category'}
                </button>
                {editingCatId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCatId(null);
                      setCatName('');
                      setCatDesc('');
                      setCatImageUrl('');
                      setCatSubCategories('');
                      setCatActive(true);
                    }}
                    className="px-4 py-2 border border-[#B99A54] text-xs rounded-lg"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="bg-white border border-[#B99A54]/40 rounded-xl p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={getCategoryCoverImage(cat, allProductsForOwner)}
                      alt={cat.name}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-lg object-cover border border-[#B99A54]/60 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-[#214B38] truncate">{cat.name}</p>
                      <p className="text-xs text-[#4A5D52] tabular-nums">
                        Order #{cat.displayOrder} · {cat.isActive ? 'Visible' : 'Hidden'}
                      </p>
                      {cat.subCategories && cat.subCategories.length > 0 && (
                        <p className="text-[11px] text-[#743638] mt-0.5 truncate">
                          Sub-categories: {cat.subCategories.join(', ')}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        void updateDoc(doc(db, 'categories', cat.id), {
                          displayOrder: Math.max(1, cat.displayOrder - 1),
                          updatedAt: serverTimestamp(),
                        }).then(() => refreshCatalog())
                      }
                      aria-label="Move category up"
                      className="p-1.5 border border-[#B99A54]/40 rounded hover:bg-[#F7F2E8]"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void updateDoc(doc(db, 'categories', cat.id), {
                          displayOrder: cat.displayOrder + 1,
                          updatedAt: serverTimestamp(),
                        }).then(() => refreshCatalog())
                      }
                      aria-label="Move category down"
                      className="p-1.5 border border-[#B99A54]/40 rounded hover:bg-[#F7F2E8]"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    {cat.slug !== 'all-products' && (
                      <button
                        type="button"
                        onClick={() => void handleToggleCategoryActive(cat)}
                        className="px-2 py-1 text-[11px] border border-[#B99A54]/40 rounded"
                      >
                        {cat.isActive ? 'Hide' : 'Show'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCatId(cat.id);
                        setCatName(cat.name);
                        setCatDesc(cat.description || '');
                        setCatImageUrl(getCategoryCoverImage(cat, allProductsForOwner));
                        setCatSubCategories((cat.subCategories || []).join(', '));
                        setCatActive(cat.isActive);
                      }}
                      className="px-2.5 py-1 text-xs bg-[#F7F2E8] border border-[#B99A54]/50 rounded font-medium"
                    >
                      Edit
                    </button>
                    {cat.slug !== 'all-products' && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteCategory(cat)}
                        className="p-1.5 text-[#743638]"
                        aria-label={`Delete ${cat.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ORDERS & CUSTOM ORDERS TAB */}
        {activeTab === 'orders' && (
          <div className="space-y-6">
            <h1 className="font-display text-3xl font-bold text-[#214B38]">
              Order &amp; Custom Request Management
            </h1>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex p-1 bg-[#E9E0D0] rounded-lg border border-[#B99A54]/40">
                <button
                  type="button"
                  onClick={() => setOrderSubTab('standard')}
                  className={`px-4 py-1.5 text-xs sm:text-sm font-medium rounded-md ${
                    orderSubTab === 'standard' ? 'bg-[#214B38] text-[#F7F2E8]' : 'text-[#214B38]'
                  }`}
                >
                  Product Orders ({orders.length})
                </button>
                <button
                  type="button"
                  onClick={() => setOrderSubTab('custom')}
                  className={`px-4 py-1.5 text-xs sm:text-sm font-medium rounded-md ${
                    orderSubTab === 'custom' ? 'bg-[#214B38] text-[#F7F2E8]' : 'text-[#214B38]'
                  }`}
                >
                  Custom Designs ({customOrders.length})
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search name, order #, phone..."
                  className="px-3 py-2 text-sm bg-white border border-[#B99A54]/50 rounded-lg"
                />
                <select
                  value={orderStatusFilter}
                  onChange={(e) => setOrderStatusFilter(e.target.value as 'All' | OrderStatus)}
                  className="px-3 py-2 text-sm bg-white border border-[#B99A54]/50 rounded-lg"
                >
                  <option value="All">All Statuses</option>
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {orderSubTab === 'standard' ? (
              <div className="space-y-4">
                {filteredOrders.length === 0 ? (
                  <p className="bg-white border border-[#B99A54]/40 rounded-xl p-8 text-center text-sm text-[#4A5D52]">
                    No product orders found.
                  </p>
                ) : (
                  filteredOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="bg-white border border-[#B99A54]/45 rounded-xl p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9E0D0] pb-3">
                        <div>
                          <p className="font-bold text-[#214B38] tabular-nums">
                            {ord.orderNumber} · {ord.customerName}
                          </p>
                          <p className="text-xs text-[#4A5D52]">
                            {ord.customerPhone} · {ord.customerEmail}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <select
                            value={ord.status}
                            onChange={(e) =>
                              void handleUpdateOrderStatus(
                                'orders',
                                ord.id,
                                e.target.value as OrderStatus,
                              )
                            }
                            className="px-3 py-1.5 text-xs font-semibold bg-[#F7F2E8] border border-[#B99A54] rounded-lg"
                          >
                            {ORDER_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                          <a
                            href={buildWhatsAppUrl(
                              `Hello ${ord.customerName}, regarding your TWINKLE ART STUDIO order ${ord.orderNumber} (Status: ${ord.status}).`,
                              ord.customerPhone,
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 bg-[#743638] text-[#F7F2E8] rounded-lg text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            WhatsApp
                          </a>
                        </div>
                      </div>

                      <div className="space-y-1 text-sm tabular-nums">
                        {ord.items.map((it, idx) => (
                          <div key={idx} className="flex justify-between">
                            <span>
                              {it.productName} ({it.size}
                              {it.color ? `, ${it.color}` : ''}) × {it.quantity}
                            </span>
                            <span className="font-semibold">
                              {formatInr(it.price * it.quantity)}
                            </span>
                          </div>
                        ))}
                        <div className="flex justify-between font-bold text-[#214B38] pt-1 border-t border-[#E9E0D0]">
                          <span>Total</span>
                          <span>{formatInr(ord.totalAmount)}</span>
                        </div>
                      </div>

                      <p className="text-xs text-[#4A5D52]">
                        <strong>Address:</strong> {ord.shippingAddress}
                        {ord.customerNotes ? ` · Note: ${ord.customerNotes}` : ''}
                      </p>

                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={noteDrafts[ord.id] ?? ord.internalNotes ?? ''}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({ ...prev, [ord.id]: e.target.value }))
                          }
                          placeholder="Internal studio note (e.g. courier tracking, dispatch date)..."
                          className="flex-1 px-3 py-1.5 text-xs bg-[#F7F2E8]/60 border border-[#B99A54]/45 rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => void handleSaveOrderNote('orders', ord.id)}
                          className="px-3 py-1.5 bg-[#214B38] text-[#F7F2E8] rounded-lg text-xs font-medium"
                        >
                          Save Note
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {filteredCustomOrders.length === 0 ? (
                  <p className="bg-white border border-[#B99A54]/40 rounded-xl p-8 text-center text-sm text-[#4A5D52]">
                    No custom design requests found.
                  </p>
                ) : (
                  filteredCustomOrders.map((req) => (
                    <div
                      key={req.id}
                      className="bg-white border border-[#B99A54]/45 rounded-xl p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9E0D0] pb-3">
                        <div>
                          <p className="font-bold text-[#214B38] tabular-nums">
                            {req.requestNumber} · {req.customerName}
                          </p>
                          <p className="text-xs text-[#4A5D52]">
                            {req.artworkType} ({req.desiredSize}) · WhatsApp: {req.whatsappNumber}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <select
                            value={req.status}
                            onChange={(e) =>
                              void handleUpdateOrderStatus(
                                'customOrders',
                                req.id,
                                e.target.value as OrderStatus,
                              )
                            }
                            className="px-3 py-1.5 text-xs font-semibold bg-[#F7F2E8] border border-[#B99A54] rounded-lg"
                          >
                            {ORDER_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                          <a
                            href={buildWhatsAppUrl(
                              `Hello ${req.customerName}, regarding your custom artwork request ${req.requestNumber} (${req.artworkType}) at TWINKLE ART STUDIO.`,
                              req.whatsappNumber,
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 bg-[#743638] text-[#F7F2E8] rounded-lg text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            WhatsApp
                          </a>
                        </div>
                      </div>

                      <p className="text-sm text-[#36493E]">{req.designDescription}</p>
                      <div className="flex flex-wrap gap-4 text-xs text-[#4A5D52]">
                        {req.preferredColors && <span>Colours: {req.preferredColors}</span>}
                        {req.budget && <span>Budget: {req.budget}</span>}
                        {req.additionalInstructions && (
                          <span>Instructions: {req.additionalInstructions}</span>
                        )}
                      </div>

                      {customRefPreviews[req.id] && (
                        <img
                          src={customRefPreviews[req.id]}
                          alt="Customer reference"
                          className="h-28 w-28 rounded-lg object-cover border border-[#B99A54]"
                        />
                      )}

                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={noteDrafts[req.id] ?? req.internalNotes ?? ''}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({ ...prev, [req.id]: e.target.value }))
                          }
                          placeholder="Internal quote or progress note..."
                          className="flex-1 px-3 py-1.5 text-xs bg-[#F7F2E8]/60 border border-[#B99A54]/45 rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => void handleSaveOrderNote('customOrders', req.id)}
                          className="px-3 py-1.5 bg-[#214B38] text-[#F7F2E8] rounded-lg text-xs font-medium"
                        >
                          Save Note
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}

        {/* REVIEWS & CONTACT INBOX TAB */}
        {activeTab === 'reviews' && (
          <div className="space-y-8">
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="font-display text-3xl font-bold text-[#214B38]">
                  Review Moderation &amp; Testimonials
                </h1>
                <button
                  type="button"
                  onClick={() => setShowReviewForm((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#214B38] text-[#F7F2E8] rounded-lg text-xs font-semibold"
                >
                  <Plus className="h-4 w-4" />
                  {showReviewForm ? 'Close Form' : 'Add Customer Review'}
                </button>
              </div>

              {showReviewForm && (
                <form
                  onSubmit={handleCreateOwnerReview}
                  className="bg-white border-2 border-[#B99A54] rounded-xl p-5 space-y-3 max-w-2xl"
                >
                  <h2 className="font-display text-xl font-bold text-[#214B38]">
                    Publish Direct Client Review (WhatsApp / Instagram Feedback)
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      required
                      value={revCustomerName}
                      onChange={(e) => setRevCustomerName(e.target.value)}
                      placeholder="Customer Name *"
                      className="px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                    />
                    <select
                      value={revRating}
                      onChange={(e) => setRevRating(Number(e.target.value))}
                      className="px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                    >
                      <option value={5}>5 Stars (★★★★★)</option>
                      <option value={4}>4 Stars (★★★★)</option>
                      <option value={3}>3 Stars (★★★)</option>
                      <option value={2}>2 Stars (★★)</option>
                      <option value={1}>1 Star (★)</option>
                    </select>
                    <select
                      value={revProductId}
                      onChange={(e) => setRevProductId(e.target.value)}
                      className="px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                    >
                      <option value="">General Studio Review</option>
                      {allProductsForOwner.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    rows={3}
                    required
                    value={revComment}
                    onChange={(e) => setRevComment(e.target.value)}
                    placeholder="Customer review text (at least 5 characters)..."
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-[#214B38] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={revFeatured}
                        onChange={(e) => setRevFeatured(e.target.checked)}
                      />
                      Highlight on Homepage Reviews
                    </label>
                    <button
                      type="submit"
                      disabled={busyAction === 'save-review'}
                      className="px-4 py-2 bg-[#743638] text-[#F7F2E8] rounded-lg text-xs font-semibold disabled:opacity-60"
                    >
                      {busyAction === 'save-review' ? 'Publishing...' : 'Publish Review Live'}
                    </button>
                  </div>
                </form>
              )}

              {allReviews.length === 0 ? (
                <p className="bg-white border border-[#B99A54]/40 rounded-xl p-6 text-sm text-[#4A5D52]">
                  No customer reviews submitted yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {allReviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="bg-white border border-[#B99A54]/45 rounded-xl p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#214B38]">{rev.customerName}</span>
                          <span className="text-xs text-[#B99A54] flex items-center">
                            {Array.from({ length: rev.rating }).map((_, i) => (
                              <Star key={i} className="h-3.5 w-3.5 fill-current" />
                            ))}
                          </span>
                          <span className="text-xs text-[#743638] font-semibold">
                            · {rev.status.toUpperCase()}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleReviewAction(rev, 'approved')}
                            className="px-2.5 py-1 bg-[#214B38] text-[#F7F2E8] rounded text-xs font-medium inline-flex items-center gap-1"
                          >
                            <Check className="h-3 w-3" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleReviewAction(rev, 'hidden')}
                            className="px-2.5 py-1 border border-[#B99A54] text-[#214B38] rounded text-xs font-medium"
                          >
                            Hide
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleReviewAction(rev, 'rejected')}
                            className="px-2.5 py-1 border border-[#743638]/40 text-[#743638] rounded text-xs font-medium"
                          >
                            Reject
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleReviewAction(rev, 'approved', !rev.isFeatured)
                            }
                            className={`px-2.5 py-1 rounded text-xs font-medium border ${
                              rev.isFeatured
                                ? 'bg-[#B99A54] text-[#1A3B2C] border-[#B99A54]'
                                : 'border-[#B99A54] text-[#214B38]'
                            }`}
                          >
                            {rev.isFeatured ? 'Featured' : 'Feature'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteDoc(doc(db, 'reviews', rev.id))}
                            className="p-1 text-[#743638]"
                            aria-label="Delete review"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                      <p className="text-sm text-[#36493E]">{rev.comment}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#214B38]">
                Customer Contact Enquiries
              </h2>
              {contactMessages.length === 0 ? (
                <p className="bg-white border border-[#B99A54]/40 rounded-xl p-6 text-sm text-[#4A5D52]">
                  No contact messages yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {contactMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className="bg-white border border-[#B99A54]/45 rounded-xl p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#214B38]">
                            {msg.subject} — {msg.name}
                          </p>
                          <p className="text-xs text-[#4A5D52]">
                            {msg.email} {msg.phone ? `· ${msg.phone}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void updateDoc(doc(db, 'contactMessages', msg.id), {
                              status: msg.status === 'New' ? 'Replied' : 'New',
                              updatedAt: serverTimestamp(),
                            })
                          }
                          className={`px-3 py-1 rounded text-xs font-semibold ${
                            msg.status === 'Replied'
                              ? 'bg-[#E9E0D0] text-[#214B38]'
                              : 'bg-[#743638] text-[#F7F2E8]'
                          }`}
                        >
                          {msg.status === 'New' ? 'Mark Replied' : 'Replied'}
                        </button>
                      </div>
                      <p className="text-sm text-[#36493E]">{msg.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* CONTENT, FAQS & SEO TAB */}
        {activeTab === 'content' && (
          <div className="space-y-8">
            <h1 className="font-display text-3xl font-bold text-[#214B38]">
              Website Content, Branding &amp; SEO
            </h1>

            <form
              onSubmit={handleSaveSiteSettings}
              className="bg-white border border-[#B99A54]/45 rounded-2xl p-6 space-y-5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Business Name
                  </label>
                  <input
                    type="text"
                    required
                    value={contentDraft.businessName}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, businessName: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Brand Tagline
                  </label>
                  <input
                    type="text"
                    required
                    value={contentDraft.tagline}
                    onChange={(e) => setContentDraft((p) => ({ ...p, tagline: e.target.value }))}
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Owner Name
                  </label>
                  <input
                    type="text"
                    required
                    value={contentDraft.ownerName}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, ownerName: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Studio Location
                  </label>
                  <input
                    type="text"
                    required
                    value={contentDraft.location}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, location: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    About Section Heading
                  </label>
                  <input
                    type="text"
                    value={contentDraft.aboutHeading}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, aboutHeading: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Footer Thank-You Note
                  </label>
                  <input
                    type="text"
                    value={contentDraft.footerNote}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, footerNote: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#214B38] mb-1">
                  Top Announcement Banner Text
                </label>
                <input
                  type="text"
                  value={contentDraft.announcementText}
                  onChange={(e) =>
                    setContentDraft((p) => ({ ...p, announcementText: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Homepage Hero Heading
                  </label>
                  <input
                    type="text"
                    required
                    value={contentDraft.heroHeading}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, heroHeading: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Homepage Hero Description
                  </label>
                  <input
                    type="text"
                    required
                    value={contentDraft.heroDescription}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, heroDescription: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3 bg-[#F7F2E8]/60 border border-[#B99A54]/40 rounded-lg space-y-2">
                  <p className="text-xs font-semibold text-[#214B38]">Homepage Hero Photo</p>
                  <div className="flex items-center gap-3">
                    {contentDraft.heroImageUrl && (
                      <img
                        src={contentDraft.heroImageUrl}
                        alt="Hero preview"
                        className="w-16 h-16 rounded-lg object-cover border border-[#B99A54]/60 shrink-0"
                      />
                    )}
                    <label className="inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-[#B99A54] rounded text-xs font-medium cursor-pointer">
                      <ImagePlus className="h-3.5 w-3.5" />
                      Upload New Hero Photo
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handleUploadBrandingImage('heroImageUrl', e)}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div className="p-3 bg-[#F7F2E8]/60 border border-[#B99A54]/40 rounded-lg space-y-2">
                  <p className="text-xs font-semibold text-[#214B38]">
                    Studio Logo (White &amp; Gold TAS Monogram by default)
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    {contentDraft.logoUrl && (
                      <img
                        src={contentDraft.logoUrl}
                        alt="Logo preview"
                        className="w-16 h-12 rounded-xl object-contain border border-[#B99A54] bg-[#214B38] p-1 shrink-0"
                      />
                    )}
                    <label className="inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-[#B99A54] rounded text-xs font-medium cursor-pointer">
                      <ImagePlus className="h-3.5 w-3.5" />
                      Upload Logo
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handleUploadBrandingImage('logoUrl', e)}
                        className="hidden"
                      />
                    </label>
                    {contentDraft.logoUrl !== DEFAULT_SITE_SETTINGS.logoUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setContentDraft((p) => ({
                            ...p,
                            logoUrl: DEFAULT_SITE_SETTINGS.logoUrl,
                          }))
                        }
                        className="px-2.5 py-1.5 text-xs text-[#743638] border border-[#743638]/40 rounded"
                      >
                        Use Studio Seal
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#214B38] mb-1">
                  About Me Story (First-Person)
                </label>
                <textarea
                  rows={4}
                  value={contentDraft.aboutContent}
                  onChange={(e) =>
                    setContentDraft((p) => ({ ...p, aboutContent: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Featured Heading
                  </label>
                  <input
                    type="text"
                    value={contentDraft.featuredHeading}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, featuredHeading: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Best Selling Heading
                  </label>
                  <input
                    type="text"
                    value={contentDraft.bestSellerHeading}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, bestSellerHeading: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    New Arrivals Heading
                  </label>
                  <input
                    type="text"
                    value={contentDraft.newArrivalHeading}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, newArrivalHeading: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    WhatsApp Number
                  </label>
                  <input
                    type="text"
                    value={contentDraft.whatsappNumber}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, whatsappNumber: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Business Email
                  </label>
                  <input
                    type="email"
                    value={contentDraft.businessEmail}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, businessEmail: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Instagram Handle
                  </label>
                  <input
                    type="text"
                    value={contentDraft.instagramHandle}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, instagramHandle: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    YouTube Handle
                  </label>
                  <input
                    type="text"
                    value={contentDraft.youtubeHandle}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, youtubeHandle: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Facebook Name
                  </label>
                  <input
                    type="text"
                    value={contentDraft.facebookName}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, facebookName: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Preparation Days (Min)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={contentDraft.preparationDays}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, preparationDays: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Packaging Info
                  </label>
                  <input
                    type="text"
                    value={contentDraft.packagingNote}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, packagingNote: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    Shipping Info
                  </label>
                  <input
                    type="text"
                    value={contentDraft.shippingNote}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, shippingNote: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    SEO Page Title
                  </label>
                  <input
                    type="text"
                    value={contentDraft.seoTitle}
                    onChange={(e) => setContentDraft((p) => ({ ...p, seoTitle: e.target.value }))}
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#214B38] mb-1">
                    SEO Meta Description
                  </label>
                  <input
                    type="text"
                    value={contentDraft.seoDescription}
                    onChange={(e) =>
                      setContentDraft((p) => ({ ...p, seoDescription: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-[#214B38] cursor-pointer">
                <input
                  type="checkbox"
                  checked={contentDraft.showReviewsPublicly}
                  onChange={(e) =>
                    setContentDraft((p) => ({ ...p, showReviewsPublicly: e.target.checked }))
                  }
                />
                Show Approved Customer Reviews on Public Website
              </label>

              <div>
                <button
                  type="submit"
                  disabled={busyAction === 'save-settings'}
                  className="px-6 py-2.5 bg-[#214B38] text-[#F7F2E8] rounded-lg text-sm font-semibold hover:bg-[#193A2B] disabled:opacity-60"
                >
                  {busyAction === 'save-settings' ? 'Saving...' : 'Save All Website Changes'}
                </button>
              </div>
            </form>

            {/* FAQ Manager */}
            <div className="bg-white border border-[#B99A54]/45 rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#214B38] flex items-center gap-2">
                <HelpCircle className="h-5 w-5 text-[#743638]" />
                Manage FAQs
              </h2>

              <form onSubmit={handleSaveFaq} className="space-y-3">
                <input
                  type="text"
                  required
                  value={faqQ}
                  onChange={(e) => setFaqQ(e.target.value)}
                  placeholder={editingFaqId ? 'Edit FAQ Question' : 'New FAQ Question'}
                  className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                />
                <textarea
                  rows={2}
                  required
                  value={faqA}
                  onChange={(e) => setFaqA(e.target.value)}
                  placeholder={editingFaqId ? 'Edit FAQ Answer' : 'FAQ Answer'}
                  className="w-full px-3 py-2 text-sm bg-[#F7F2E8]/60 border border-[#B99A54]/50 rounded-lg"
                />
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 text-xs text-[#214B38] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={faqActive}
                      onChange={(e) => setFaqActive(e.target.checked)}
                    />
                    Visible on Public FAQ Page
                  </label>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#743638] text-[#F7F2E8] rounded-lg text-xs font-semibold"
                  >
                    {editingFaqId ? 'Update FAQ' : 'Add FAQ'}
                  </button>
                  {editingFaqId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingFaqId(null);
                        setFaqQ('');
                        setFaqA('');
                        setFaqActive(true);
                      }}
                      className="px-3 py-2 border border-[#B99A54] text-xs rounded-lg"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>

              <div className="space-y-2 pt-2">
                {faqs.map((f) => (
                  <div
                    key={f.id}
                    className="p-3 bg-[#F7F2E8]/50 border border-[#B99A54]/30 rounded-lg flex items-start justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#214B38]">
                        {f.question}
                        {!f.isActive && (
                          <span className="ml-2 text-[10px] text-[#743638] uppercase">
                            (Hidden)
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[#4A5D52] mt-0.5">{f.answer}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingFaqId(f.id);
                          setFaqQ(f.question);
                          setFaqA(f.answer);
                          setFaqActive(f.isActive);
                        }}
                        className="px-2.5 py-1 text-xs bg-white border border-[#B99A54]/60 rounded font-medium text-[#214B38]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void deleteDoc(doc(db, 'faqs', f.id))
                            .then(() => {
                              notify('FAQ deleted.');
                              return refreshCatalog();
                            })
                            .catch((err) =>
                              notify(
                                `Could not delete FAQ: ${extractReadableError(err, 'Delete failed.')}`,
                                'error',
                              ),
                            )
                        }
                        className="text-[#743638] p-1"
                        aria-label="Delete FAQ"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* QR CODE & GOOGLE SEARCH TAB */}
        {activeTab === 'qr' && (
          <div className="space-y-6">
            <h1 className="font-display text-3xl font-bold text-[#214B38]">
              Public Store QR Code &amp; Google Search Readiness
            </h1>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white border border-[#B99A54]/45 rounded-2xl p-6 text-center space-y-4">
                <h2 className="font-display text-2xl font-bold text-[#214B38]">
                  Shareable Public Store QR Code
                </h2>
                <p className="text-xs text-[#4A5D52]">
                  Scanning this QR code opens your public storefront directly (never your private
                  owner dashboard).
                </p>
                <div className="inline-block p-4 bg-[#F7F2E8] border border-[#B99A54] rounded-xl">
                  <img
                    src="/api/qr"
                    alt="Twinkle Art Studio Public Website QR Code"
                    className="w-48 h-48 mx-auto"
                  />
                </div>
                <div className="flex flex-wrap justify-center gap-3">
                  <a
                    href="/api/qr?download=1"
                    download="twinkle-art-studio-qr.png"
                    className="px-4 py-2.5 bg-[#214B38] text-[#F7F2E8] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Download className="h-4 w-4" />
                    Download PNG QR Code
                  </a>
                  <button
                    type="button"
                    disabled={busyAction === 'qr-card'}
                    onClick={() => void downloadBrandedQrFrontCard()}
                    className="px-4 py-2.5 bg-[#B99A54] text-[#1A3B2C] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#C9AA64] disabled:opacity-60"
                  >
                    <Sparkles className="h-4 w-4" />
                    {busyAction === 'qr-card'
                      ? 'Building Front...'
                      : 'Download Bilingual Front Card (PNG)'}
                  </button>
                  <button
                    type="button"
                    disabled={busyAction === 'qr-back'}
                    onClick={() => void downloadBrandedBackTemplateCard()}
                    className="px-4 py-2.5 bg-[#743638] text-[#F7F2E8] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#5E2A2C] disabled:opacity-60"
                  >
                    <Download className="h-4 w-4 text-[#E6C67C]" />
                    {busyAction === 'qr-back'
                      ? 'Building Backside...'
                      : 'Download Bilingual Backside Card (PNG)'}
                  </button>
                </div>
              </div>

              <div className="bg-white border border-[#B99A54]/45 rounded-2xl p-6 space-y-4">
                <h2 className="font-display text-2xl font-bold text-[#214B38]">
                  Google Search Console Setup
                </h2>
                <p className="text-sm text-[#4A5D52] leading-relaxed">
                  Your public pages include SEO titles, descriptions, Schema.org local business
                  data, <code>robots.txt</code>, and a live <code>sitemap.xml</code>, while keeping{' '}
                  <code>/owner</code> and customer private pages out of Google indexing.
                </p>
                <div className="space-y-2 text-xs text-[#214B38]">
                  <p>
                    <strong>Locked Public Store URL:</strong>{' '}
                    <code className="bg-[#F7F2E8] px-1.5 py-0.5 rounded font-semibold">
                      https://twinkleartstudio78.onrender.com
                    </code>
                  </p>
                  <p>
                    1. Visit <strong>search.google.com/search-console</strong> and select{' '}
                    <strong>Add Property → URL prefix</strong>.
                  </p>
                  <p>
                    2. Enter exact URL:{' '}
                    <code className="bg-[#F7F2E8] px-1.5 py-0.5 rounded font-semibold">
                      https://twinkleartstudio78.onrender.com
                    </code>
                  </p>
                  <p>
                    3. Open <strong>Sitemaps</strong> in Search Console and submit:{' '}
                    <code className="bg-[#F7F2E8] px-1.5 py-0.5 rounded font-semibold">
                      https://twinkleartstudio78.onrender.com/sitemap.xml
                    </code>
                  </p>
                  <p>
                    4. Your <code>robots.txt</code> is ready at{' '}
                    <code className="bg-[#F7F2E8] px-1.5 py-0.5 rounded font-semibold">
                      https://twinkleartstudio78.onrender.com/robots.txt
                    </code>
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 pt-2 text-xs">
                  <a
                    href="/sitemap.xml"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-2 bg-[#F7F2E8] border border-[#B99A54] rounded-lg font-semibold text-[#214B38]"
                  >
                    Open sitemap.xml
                  </a>
                  <a
                    href="/robots.txt"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-2 bg-[#F7F2E8] border border-[#B99A54] rounded-lg font-semibold text-[#214B38]"
                  >
                    Open robots.txt
                  </a>
                </div>
              </div>
            </div>

            {/* Live Front & Back Bilingual Card Preview */}
            <div className="bg-white border border-[#B99A54]/45 rounded-2xl p-6 space-y-5">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#214B38]">
                  Live Front &amp; Back Card Design Preview (Ready to Print)
                </h2>
                <p className="text-xs text-[#4A5D52] mt-1">
                  Auto-aligned English &amp; Odia luxury cards matching your Royal Green, Cream &amp;
                  Antique Gold website — zero cut-off text, print-ready high resolution PNG.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                <div className="bg-[#F7F2E8]/70 border border-[#B99A54]/45 rounded-xl p-4 space-y-3 text-center">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#214B38]">
                    Front Side — QR Scanner &amp; Brand Seal
                  </p>
                  <div className="max-w-xs mx-auto rounded-xl overflow-hidden border border-[#B99A54]/60 shadow-sm bg-[#214B38]">
                    {qrFrontPreviewUrl ? (
                      <img
                        src={qrFrontPreviewUrl}
                        alt="Front QR Template Card Preview"
                        className="w-full h-auto block"
                      />
                    ) : (
                      <div className="aspect-[12/17] flex items-center justify-center text-xs text-[#F7F2E8]/80 p-6">
                        Generating high-resolution front card preview...
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={busyAction === 'qr-card'}
                    onClick={() => void downloadBrandedQrFrontCard()}
                    className="px-4 py-2 bg-[#214B38] text-[#F7F2E8] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#193A2B] disabled:opacity-60"
                  >
                    <Download className="h-3.5 w-3.5 text-[#B99A54]" />
                    Download Front Card (PNG)
                  </button>
                </div>

                <div className="bg-[#F7F2E8]/70 border border-[#B99A54]/45 rounded-xl p-4 space-y-3 text-center">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#743638]">
                    Back Side — Aesthetic Creations Showcase
                  </p>
                  <div className="max-w-xs mx-auto rounded-xl overflow-hidden border border-[#B99A54]/60 shadow-sm bg-[#F7F2E8]">
                    {qrBackPreviewUrl ? (
                      <img
                        src={qrBackPreviewUrl}
                        alt="Backside QR Template Card Preview"
                        className="w-full h-auto block"
                      />
                    ) : (
                      <div className="aspect-[12/17] flex items-center justify-center text-xs text-[#4A5D52] p-6">
                        Generating high-resolution backside card preview...
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={busyAction === 'qr-back'}
                    onClick={() => void downloadBrandedBackTemplateCard()}
                    className="px-4 py-2 bg-[#743638] text-[#F7F2E8] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#5E2A2C] disabled:opacity-60"
                  >
                    <Download className="h-3.5 w-3.5 text-[#E6C67C]" />
                    Download Backside Card (PNG)
                  </button>
                </div>
              </div>
            </div>

            {/* Download All Aesthetic Studio Photos & QR Card Backside Library */}
            <div className="bg-white border border-[#B99A54]/45 rounded-2xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#214B38]">
                    Aesthetic Template &amp; Studio Photos ({STUDIO_GENERATED_ASSETS.length} Ready to Download)
                  </h2>
                  <p className="text-xs text-[#4A5D52] mt-1">
                    Download the ready-made aesthetic template backside photos or any royal handmade
                    product photo below to design your visiting card, flyer, or QR standee.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyAction === 'batch-dl'}
                  onClick={async () => {
                    const list =
                      assetGroupFilter === 'All'
                        ? STUDIO_GENERATED_ASSETS
                        : STUDIO_GENERATED_ASSETS.filter((a) => a.group === assetGroupFilter);
                    setBusyAction('batch-dl');
                    notify(`Starting download of ${list.length} photos...`);
                    for (const item of list) {
                      await downloadImageFile(item.url, item.filename);
                      await new Promise((r) => setTimeout(r, 220));
                    }
                    setBusyAction(null);
                    notify(`Downloaded ${list.length} studio photos!`);
                  }}
                  className="px-4 py-2 bg-[#214B38] text-[#F7F2E8] rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#193A2B] disabled:opacity-60 shrink-0"
                >
                  <Download className="h-3.5 w-3.5 text-[#B99A54]" />
                  {busyAction === 'batch-dl'
                    ? 'Downloading...'
                    : `Download ${assetGroupFilter === 'All' ? 'All' : assetGroupFilter} Photos`}
                </button>
              </div>

              {/* Filter Chips */}
              <div className="flex flex-wrap gap-2">
                {[
                  'All',
                  'Template Backside',
                  'Wedding & Gifts',
                  'Sinhasan, Stool & Khatuli',
                  'Jagannath & Puja',
                  'Home & Mirror Decor',
                ].map((grp) => {
                  const count =
                    grp === 'All'
                      ? STUDIO_GENERATED_ASSETS.length
                      : STUDIO_GENERATED_ASSETS.filter((a) => a.group === grp).length;
                  const active = assetGroupFilter === grp;
                  return (
                    <button
                      key={grp}
                      type="button"
                      onClick={() => setAssetGroupFilter(grp)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                        active
                          ? 'bg-[#214B38] text-[#F7F2E8] border-[#214B38]'
                          : 'bg-[#F7F2E8] text-[#214B38] border-[#B99A54]/50 hover:bg-[#E9E0D0]'
                      }`}
                    >
                      {grp} ({count})
                    </button>
                  );
                })}
              </div>

              {/* Photo Cards Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {(assetGroupFilter === 'All'
                  ? STUDIO_GENERATED_ASSETS
                  : STUDIO_GENERATED_ASSETS.filter((a) => a.group === assetGroupFilter)
                ).map((asset) => (
                  <div
                    key={asset.id}
                    className="bg-[#F7F2E8]/60 border border-[#B99A54]/45 rounded-xl overflow-hidden flex flex-col"
                  >
                    <div className="aspect-square bg-[#E9E0D0] overflow-hidden">
                      <img
                        src={asset.url}
                        alt={asset.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-[#743638]">
                          {asset.group}
                        </p>
                        <p className="text-xs font-semibold text-[#214B38] line-clamp-2 mt-0.5">
                          {asset.title}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void downloadImageFile(asset.url, asset.filename)}
                        className="w-full py-1.5 px-2 bg-[#214B38] text-[#F7F2E8] rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 hover:bg-[#193A2B]"
                      >
                        <Download className="h-3 w-3 text-[#B99A54]" />
                        Download JPG
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
