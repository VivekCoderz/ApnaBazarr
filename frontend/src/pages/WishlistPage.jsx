import { Link } from 'react-router-dom';
import { Heart, ArrowLeft } from 'lucide-react';
import ProductCard from '../components/ProductCard';
import { useSeo } from '../utils/seo';

export default function WishlistPage({ wishlistItems, onAddToCart, onToggleWishlist, cartItems }) {
  useSeo({ title: 'My Wishlist | Dhagaro', path: '/wishlist', noindex: true });
  const count = wishlistItems.length;

  return (
    <div className="py-6 sm:py-10 bg-slate-50 min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4 sm:space-y-6">

        {/* Header: same card style as the cart */}
        <div className="flex items-center justify-between gap-3 bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-xs">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-3xl font-bold text-brand-navy tracking-tight">My Wishlist</h1>
            <p className="text-sm text-slate-500">{count === 1 ? '1 saved item' : `${count} saved items`}</p>
          </div>
          <Link to="/shop" className="min-h-10 text-sm font-semibold text-brand-navy flex items-center gap-1 hover:underline shrink-0">
            <ArrowLeft className="w-4 h-4" />
            <span>Continue shopping</span>
          </Link>
        </div>

        {count === 0 ? (
          <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center space-y-4">
            <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto">
              <Heart className="w-8 h-8 stroke-[1.5]" />
            </div>
            <h2 className="text-lg font-semibold text-slate-800">Your wishlist is empty</h2>
            <p className="text-sm text-slate-500 max-w-sm mx-auto">
              Tap the heart on any bath mat to save it here, then come back when you are ready to order.
            </p>
            <Link to="/shop" className="inline-flex min-h-11 items-center px-6 bg-brand-cta hover:bg-brand-cta-hover text-white text-sm font-semibold rounded-lg">
              Browse bath mats
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
            {wishlistItems.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onAddToCart={onAddToCart}
                onToggleWishlist={onToggleWishlist}
                isWishlisted={true}
                isCartAdded={cartItems.some(item => item.id === product.id)}
              />
            ))}
          </div>
        )}

      </div>
    </div>
  );
}
