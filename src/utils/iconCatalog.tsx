import React from 'react';
import {
  ArrowRight,
  Award,
  Camera,
  CheckCircle2,
  Clock,
  Compass,
  CreditCard,
  Crown,
  Flame,
  Gift,
  Globe,
  Headphones,
  Heart,
  Layers,
  Lock,
  MapPin,
  Mail,
  MessageCircle,
  Moon,
  Package,
  Palette,
  Percent,
  Phone,
  RefreshCw,
  Rocket,
  Send,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Sliders,
  Sparkles,
  Star,
  Sun,
  Tag,
  ThumbsUp,
  Ticket,
  TrendingUp,
  Truck,
  Users,
  Zap,
} from 'lucide-react';

export interface IconCatalogEntry {
  name: string;
  label: string;
  labelRu: string;
  tags: string[];
  Component: React.FC<{ className?: string; color?: string; strokeWidth?: number; size?: number }>;
}

export const ICON_CATALOG: IconCatalogEntry[] = [
  { name: 'Sparkles', label: 'Sparkles', labelRu: 'Искры / Премиум', tags: ['magic', 'new', 'featured', 'highlight', 'звезды'], Component: Sparkles },
  { name: 'Star', label: 'Star', labelRu: 'Звезда / Рейтинг', tags: ['rating', 'review', 'favorite', 'рейтинг'], Component: Star },
  { name: 'ShieldCheck', label: 'Shield Check', labelRu: 'Гарантия', tags: ['warranty', 'safe', 'secure', 'verified', 'защита'], Component: ShieldCheck },
  { name: 'Truck', label: 'Truck', labelRu: 'Доставка', tags: ['delivery', 'shipping', 'courier', 'курьер'], Component: Truck },
  { name: 'Clock', label: 'Clock', labelRu: 'Время / Срок', tags: ['timer', 'fast', 'schedule', 'таймер', 'часы'], Component: Clock },
  { name: 'Zap', label: 'Zap', labelRu: 'Молния / Быстро', tags: ['flash', 'sale', 'speed', 'быстро', 'скидка'], Component: Zap },
  { name: 'Heart', label: 'Heart', labelRu: 'Сердце / Избранное', tags: ['wishlist', 'love', 'like', 'лайк'], Component: Heart },
  { name: 'ShoppingBag', label: 'Shopping Bag', labelRu: 'Корзина / Покупки', tags: ['bag', 'cart', 'store', 'магазин'], Component: ShoppingBag },
  { name: 'Award', label: 'Award', labelRu: 'Награда / Качество', tags: ['badge', 'best', 'winner', 'качество'], Component: Award },
  { name: 'CheckCircle2', label: 'Check', labelRu: 'Галочка / Готово', tags: ['done', 'ok', 'success', 'успех'], Component: CheckCircle2 },
  { name: 'MapPin', label: 'Map Pin', labelRu: 'Локация / ПВЗ', tags: ['address', 'location', 'map', 'адрес', 'карта'], Component: MapPin },
  { name: 'Phone', label: 'Phone', labelRu: 'Телефон', tags: ['call', 'contact', 'support', 'звонок'], Component: Phone },
  { name: 'Mail', label: 'Mail', labelRu: 'Почта', tags: ['email', 'contact', 'message', 'письмо'], Component: Mail },
  { name: 'Flame', label: 'Flame', labelRu: 'Хит / Огонь', tags: ['hot', 'trend', 'drop', 'хит'], Component: Flame },
  { name: 'Tag', label: 'Tag', labelRu: 'Тег / Цена', tags: ['price', 'label', 'promo', 'цена'], Component: Tag },
  { name: 'Gift', label: 'Gift', labelRu: 'Подарок / Бонус', tags: ['bonus', 'present', 'promo', 'бонус'], Component: Gift },
  { name: 'Compass', label: 'Compass', labelRu: 'Компас / Гид', tags: ['explore', 'guide', 'nav', 'навигация'], Component: Compass },
  { name: 'Layers', label: 'Layers', labelRu: 'Слои / Стек', tags: ['stack', 'design', 'modules', 'слои'], Component: Layers },
  { name: 'Package', label: 'Package', labelRu: 'Посылка / Товар', tags: ['box', 'parcel', 'sku', 'коробка'], Component: Package },
  { name: 'CreditCard', label: 'Credit Card', labelRu: 'Оплата картой', tags: ['pay', 'checkout', 'card', 'оплата'], Component: CreditCard },
  { name: 'Lock', label: 'Lock', labelRu: 'Безопасность', tags: ['ssl', 'security', 'privacy', 'замок'], Component: Lock },
  { name: 'Globe', label: 'Globe', labelRu: 'Мир / Доставка', tags: ['world', 'web', 'domain', 'сайт'], Component: Globe },
  { name: 'Send', label: 'Send', labelRu: 'Отправить / Telegram', tags: ['telegram', 'submit', 'plane', 'телеграм'], Component: Send },
  { name: 'MessageCircle', label: 'Chat', labelRu: 'Чат / Поддержка', tags: ['whatsapp', 'support', 'chat', 'чат'], Component: MessageCircle },
  { name: 'ArrowRight', label: 'Arrow Right', labelRu: 'Стрелка вперёд', tags: ['cta', 'next', 'go', 'стрелка'], Component: ArrowRight },
  { name: 'Sun', label: 'Sun', labelRu: 'Свет / День', tags: ['light', 'day', 'bright', 'солнце'], Component: Sun },
  { name: 'Moon', label: 'Moon', labelRu: 'Ночь / Тёмная тема', tags: ['dark', 'night', 'луна'], Component: Moon },
  { name: 'Camera', label: 'Camera', labelRu: 'Фото / Студия', tags: ['photo', 'media', 'lookbook', 'камера'], Component: Camera },
  { name: 'Headphones', label: 'Headphones', labelRu: 'Аудио / Поддержка', tags: ['audio', 'tech', 'support', 'наушники'], Component: Headphones },
  { name: 'Palette', label: 'Palette', labelRu: 'Палитра / Дизайн', tags: ['color', 'design', 'style', 'цвет'], Component: Palette },
  { name: 'Percent', label: 'Percent', labelRu: 'Скидка / Процент', tags: ['sale', 'discount', 'promo', 'скидка'], Component: Percent },
  { name: 'RefreshCw', label: 'Refresh / Return', labelRu: 'Возврат / Обмен', tags: ['return', 'sync', 'exchange', 'возврат'], Component: RefreshCw },
  { name: 'ThumbsUp', label: 'Thumbs Up', labelRu: 'Рекомендуем', tags: ['like', 'approve', 'good', 'класс'], Component: ThumbsUp },
  { name: 'Users', label: 'Users', labelRu: 'Команда / Клиенты', tags: ['team', 'community', 'clients', 'люди'], Component: Users },
  { name: 'TrendingUp', label: 'Trending', labelRu: 'Рост / Аналитика', tags: ['growth', 'analytics', 'stats', 'рост'], Component: TrendingUp },
  { name: 'Crown', label: 'Crown', labelRu: 'VIP / Лидер', tags: ['vip', 'premium', 'royal', 'корона'], Component: Crown },
  { name: 'Ticket', label: 'Ticket', labelRu: 'Промокод / Купон', tags: ['coupon', 'voucher', 'promo', 'купон'], Component: Ticket },
  { name: 'Shield', label: 'Shield', labelRu: 'Щит / Защита', tags: ['security', 'trust', 'щит'], Component: Shield },
  { name: 'Rocket', label: 'Rocket', labelRu: 'Запуск / Старт', tags: ['launch', 'fast', 'startup', 'запуск'], Component: Rocket },
  { name: 'Sliders', label: 'Sliders', labelRu: 'Настройки', tags: ['settings', 'filter', 'controls', 'фильтры'], Component: Sliders },
];

const ICON_MAP = new Map<string, IconCatalogEntry['Component']>(
  ICON_CATALOG.map((entry) => [entry.name.toLowerCase(), entry.Component]),
);

export const DynamicLucideIcon: React.FC<{
  name?: string;
  color?: string;
  strokeWidth?: number;
  size?: number;
  className?: string;
}> = ({ name = 'Sparkles', color = '#18181B', strokeWidth = 2, size = 28, className }) => {
  const IconComp = ICON_MAP.get(name.toLowerCase()) ?? Sparkles;
  return <IconComp color={color} strokeWidth={strokeWidth} size={size} className={className} />;
};
