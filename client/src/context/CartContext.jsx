import { createContext, useContext, useState, useEffect } from "react";

export const CartContext = createContext();

export function CartProvider({ children }) {
    const [cart, setCart] = useState(() => {
        try {
            const saved = localStorage.getItem("cart");
            return saved ? JSON.parse(saved) : [];
        } catch {
            return [];
        }
    });

    useEffect(() => {
        localStorage.setItem("cart", JSON.stringify(cart));
    }, [cart]);

    const addToCart = (product, qty = 1) => {
        const amount = Math.max(1, parseInt(qty, 10) || 1);

        setCart(prev => {
            const existing = prev.find(item => item._id === product._id);

            if (existing) {
                return prev.map(item => {
                    if (item._id !== product._id) return item;
                    const maxStock = product.stock ?? item.stock ?? Infinity;
                    const nextQty = Math.min(item.qty + amount, maxStock);
                    return { ...item, qty: nextQty, stock: maxStock };
                });
            }

            const maxStock = product.stock ?? Infinity;
            if (maxStock <= 0) return prev;

            return [
                ...prev,
                {
                    _id: product._id,
                    name: product.name,
                    price: product.price,
                    image: product.image,
                    stock: product.stock,
                    qty: Math.min(amount, maxStock)
                }
            ];
        });
    };

    const removeFromCart = (productId) => {
        setCart(prev => prev.filter(item => item._id !== productId));
    };

    const updateQty = (productId, qty) => {
        const parsedQty = parseInt(qty, 10);

        if (Number.isNaN(parsedQty) || parsedQty <= 0) {
            removeFromCart(productId);
            return;
        }

        setCart(prev =>
            prev.map(item => {
                if (item._id !== productId) return item;
                const maxStock = item.stock ?? Infinity;
                return {
                    ...item,
                    qty: Math.min(parsedQty, maxStock)
                };
            })
        );
    };

    const clearCart = () => {
        setCart([]);
    };

    return (
        <CartContext.Provider
            value={{
                cart,
                addToCart,
                removeFromCart,
                updateQty,
                clearCart
            }}
        >
            {children}
        </CartContext.Provider>
    );
}

export function useCart() {
    return useContext(CartContext);
}
