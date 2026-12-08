import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import { formatPrice, displayName, discountPercent, isComingSoon, unavailableLabel, localImage } from '../utils/format';
import { DELIVERY_CHARGE, shipsFreeTo, categoryLabel } from '../config/store';
import { usePincode } from '../utils/location';
import Badge from './ui/Badge';
import HeartIcon from './ui/HeartIcon';

// Cloudinary resize for card images (4:5); local placeholder photos use their 480px WebP
const cardImage = (url) =>
  localImage(url, 480) || (url && url.includes('res.cloudinary.com') && url.includes('/upload/')
    // c_limit: the whole photo, never cropped, so the mat's shape and edges stay visible
    ? url.replace('/upload/', '/upload/w_480,h_480,c_limit,q_auto,f_auto/')
    : url);

// Fade a photo in once it has loaded (CSS: img[data-fade]); no re-render needed
export const markLoaded = (e) => { e.currentTarget.dataset.loaded = ''; };

// priority: first row of a grid. Loads eagerly (it is often the LCP image) and skips the fade.
export default function ProductCard({ product, onToggleWishlist, isWishlisted, compact = false, priority = false }) {
  const pincode = usePincode(); // Panipat shoppers get free delivery on everything
  const isOutOfStock = product.inStock === false || product.stock <= 0;
  const isClosed = product.seller && product.seller.isOpen === false;
  // Stars only for real reviews (rating is null when there are none)
  const hasReviews = product.reviewsCount > 0 && product.rating != null;
  const off = discountPercent(product);
  const isNew = /new/i.test(product.badge || '') && !isComingSoon(product);
  const href = `/product/${product.id}`;
  const name = displayName(product.name);

  return (
    <div className="group relative flex h-full flex-col overflow-hidden rounded-lg border border-line bg-white shadow-card transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-lift">
      <Link to={href} className="flex h-full flex-col" aria-label={`${name}, ${formatPrice(product.price)}`}>
        {/* Square image: keeps cards short so more fit on screen */}
        <span className="relative block aspect-square overflow-hidden bg-white">
          <img
            src={cardImage(product.image)}
            alt={name}
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : undefined}
            decoding="async"
            data-fade={priority ? undefined : ''}
            onLoad={priority ? undefined : markLoaded}
            onError={priority ? undefined : markLoaded}
            width="480"
            height="480"
            className={`h-full w-full object-contain p-1.5 transition-transform duration-500 group-hover:scale-105 ${isOutOfStock && !isComingSoon(product) ? 'opacity-60' : ''}`}
          />
          <span className="absolute left-2.5 top-2.5 flex flex-col items-start gap-1">
            {isOutOfStock ? (
              <Badge tone={isComingSoon(product) ? 'new' : 'muted'}>{unavailableLabel(product)}</Badge>
            ) : isClosed ? (
              <Badge tone="muted">Shop closed</Badge>
            ) : (
              <>
                {off > 0 && <Badge tone="sale">{off}% off</Badge>}
                {isNew && !compact && <Badge tone="new">New</Badge>}
              </>
            )}
          </span>
          {/* Desktop hover hint */}
          <span className="absolute inset-x-3 bottom-3 hidden translate-y-2 items-center justify-center rounded-md bg-white/95 py-2 text-sm font-semibold text-brand-navy opacity-0 shadow-card transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100 sm:flex">
            View details
          </span>
        </span>

        {/* Details */}
        <span className={`flex flex-1 flex-col gap-1 ${compact ? 'p-2.5' : 'p-3'}`}>
          {!compact && (
            <span className="text-xs font-semibold text-slate-500">{categoryLabel(product.category)}</span>
          )}
          <span className="line-clamp-2 text-sm font-semibold leading-snug text-ink group-hover:text-brand-navy">
            {name}
          </span>
          {product.colors?.length > 1 && (
            <span className="text-xs text-slate-500">{product.colors.length} colours available</span>
          )}

          {!compact && hasReviews && (
            <span className="flex items-center gap-1">
              <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
              <span className="text-xs font-semibold text-slate-700">{product.rating.toFixed(1)}</span>
              <span className="text-xs text-slate-500">({product.reviewsCount})</span>
            </span>
          )}

          <span className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-1">
            <span className="text-lg font-semibold text-brand-cta">{formatPrice(product.price)}</span>
            {product.originalPrice > product.price && (
              <s className="text-xs text-slate-500 sm:text-sm">{formatPrice(product.originalPrice)}</s>
            )}
          </span>

          {!compact && (
            <span className="text-xs font-semibold text-slate-600">
              {shipsFreeTo(product, pincode)
                ? <><span className="text-emerald-700">Free delivery</span> · COD</>
                : `₹${DELIVERY_CHARGE} delivery · COD`}
            </span>
          )}
        </span>
      </Link>

      {onToggleWishlist && (
        <button
          type="button"
          onClick={() => onToggleWishlist(product)}
          className={`absolute right-2 top-2 z-10 flex h-10 w-10 items-center justify-center rounded-full shadow-card transition-[color,background-color,transform] duration-150 motion-safe:active:scale-90 ${
            isWishlisted ? 'bg-[#B91C1C] text-white' : 'bg-white/95 text-slate-600 hover:text-[#B91C1C]'
          }`}
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
          aria-pressed={Boolean(isWishlisted)}
          title="Save to wishlist"
        >
          <HeartIcon filled={isWishlisted} className="h-[18px] w-[18px]" />
        </button>
      )}
    </div>
  );
}
