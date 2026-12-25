'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Script from 'next/script';
import { Stepper } from '@/components/ui/Stepper';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Field } from '@/components/ui/Field';
import { Price } from '@/components/ui/Price';
import { formatINR } from '@/lib/pricing/money';
import { useToast } from '@/components/ui/Toast';
import { AddressMapPicker, emptyAddress } from '@/components/shop/AddressMapPicker';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';

const steps = [
  { id: 'address', label: 'Delivery Address' },
  { id: 'email', label: 'Contact' },
  { id: 'review', label: 'Order Review' },
  { id: 'payment', label: 'Payment' },
];

export default function CheckoutPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [cartData, setCartData] = useState<any>(null);
  const [addresses, setAddresses] = useState<any[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [showNewAddressForm, setShowNewAddressForm] = useState(false);

  // New Address Form State
  const [addrName, setAddrName] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [address, setAddress] = useState(emptyAddress);
  const [addrLine2, setAddrLine2] = useState('');

  // Contact Email
  const [email, setEmail] = useState('');

  // Active Order & Coupon
  const [createdOrder, setCreatedOrder] = useState<any>(null);
  const [paymentMethod, setPaymentMethod] = useState<'RAZORPAY' | 'COD'>('RAZORPAY');
  const [couponCode, setCouponCode] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);

  // Shadowfax Pincode Serviceability & Delivery Quote
  const [serviceability, setServiceability] = useState<{
    pincode: string;
    pickupPincode?: string;
    serviceable: boolean;
    prepaid: boolean;
    cod: boolean;
    estimatedDays: string | null;
    weightKg?: number;
    zone?: string;
    shippingRatePaise?: number;
    gstPaise?: number;
    handlingFeePaise?: number;
    quotedHandlingFeePaise?: number;
    waived?: boolean;
    waivedReason?: string | null;
    message: string;
  } | null>(null);
  const [checkingServiceability, setCheckingServiceability] = useState(false);

  const activePincode = showNewAddressForm
    ? address.pincode
    : addresses.find((a) => a.id === selectedAddressId)?.pincode || '';

  useEffect(() => {
    const cleanPin = String(activePincode || '').trim();
    if (!/^[1-9][0-9]{5}$/.test(cleanPin)) {
      setServiceability(null);
      setCheckingServiceability(false);
      return;
    }

    let cancelled = false;
    setCheckingServiceability(true);
    const subtotalQuery = cartData?.subtotalPaise || 0;
    fetch(
      `/api/shipping/shadowfax/quote?pincode=${encodeURIComponent(cleanPin)}&subtotalPaise=${subtotalQuery}`
    )
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && data && typeof data.serviceable === 'boolean') {
          setServiceability(data);
        }
      })
      .catch(() => {
        if (!cancelled) setServiceability(null);
      })
      .finally(() => {
        if (!cancelled) setCheckingServiceability(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activePincode, cartData?.subtotalPaise]);

  useEffect(() => {
    if (serviceability && (!serviceability.serviceable || !serviceability.cod)) {
      setPaymentMethod((prev) => (prev === 'COD' ? 'RAZORPAY' : prev));
    }
  }, [serviceability]);

  useEffect(() => {
    const init = async () => {
      try {
        // Load cart
        const cartRes = await fetch('/api/cart');
        const cartJson = await cartRes.json();
        if (!cartRes.ok || !cartJson.items || cartJson.items.length === 0) {
          router.push('/cart');
          return;
        }
        setCartData(cartJson);

        // Load profile email
        const meRes = await fetch('/api/me');
        if (meRes.ok) {
          const meJson = await meRes.json();
          if (meJson.profile?.email) setEmail(meJson.profile.email);
          if (meJson.profile?.name) setAddrName(meJson.profile.name);
          if (meJson.profile?.phone) setAddrPhone(meJson.profile.phone);
        }

        // Load addresses
        const addrRes = await fetch('/api/addresses');
        if (addrRes.ok) {
          const addrJson = await addrRes.json();
          setAddresses(addrJson.addresses || []);
          if (addrJson.addresses && addrJson.addresses.length > 0) {
            const def = addrJson.addresses.find((a: any) => a.is_default) || addrJson.addresses[0];
            setSelectedAddressId(def.id);
          } else {
            setShowNewAddressForm(true);
          }
        }
      } catch {
        toast('Failed to load checkout details', 'error');
      } finally {
        setLoading(false);
      }
    };

    init();
  }, [router, toast]);

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (address.latitude == null || address.longitude == null) {
      toast('Choose your delivery location using search, GPS or the map.', 'error');
      return;
    }
    try {
      const res = await fetch('/api/addresses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: addrName,
          phone: addrPhone,
          ...address,
          line2: addrLine2 || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast(data.error?.message || 'Failed to save address', 'error');
      } else {
        setAddresses((prev) => [...prev, data.address]);
        setSelectedAddressId(data.address.id);
        setCreatedOrder(null);
        setShowNewAddressForm(false);
        setAddress(emptyAddress);
        setAddrLine2('');
        toast('Address saved with location pin.');
      }
    } catch {
      toast('Failed to save address', 'error');
    }
  };

  const handleDeleteAddress = async (id: string) => {
    const previous = addresses;
    const remaining = addresses.filter((a) => a.id !== id);
    setAddresses(remaining);
    if (selectedAddressId === id) {
      setSelectedAddressId(remaining[0]?.id || '');
      setCreatedOrder(null);
      if (remaining.length === 0) {
        setShowNewAddressForm(true);
      }
    }

    try {
      const res = await fetch(`/api/addresses/${id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => null);
      if (!res.ok || data?.ok === false) {
        setAddresses(previous);
        toast(data?.error?.message || 'Failed to remove address', 'error');
        return;
      }
      toast('Address removed.');
    } catch {
      setAddresses(previous);
      toast('Failed to remove address', 'error');
    }
  };

  const handleCreateOrder = async (): Promise<any | null> => {
    if (!selectedAddressId) {
      toast('Please select or add a delivery address.', 'error');
      return null;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          addressId: selectedAddressId,
          email: email.trim(),
        }),
      });

      const data = await res.json();
      if (res.status === 409) {
        toast('Stock shortage detected. Please update your cart.', 'error');
        router.push('/cart');
        return null;
      }

      if (!res.ok) {
        toast(data.error?.message || 'Order creation failed', 'error');
        return null;
      } else {
        setCreatedOrder(data.order);
        toast(`Order ${data.order.order_number} initialized!`, 'success');
        return data.order;
      }
    } catch {
      toast('Failed to process order', 'error');
      return null;
    } finally {
      setSubmitting(false);
    }
  };

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode.trim()) {
      setCouponError('Please enter a coupon code.');
      return;
    }

    setCouponLoading(true);
    setCouponError(null);

    try {
      let targetOrder = createdOrder;
      if (!targetOrder) {
        targetOrder = await handleCreateOrder();
        if (!targetOrder) {
          return;
        }
      }

      const res = await fetch(`/api/orders/${targetOrder.id}/coupon`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: couponCode }),
      });

      const data = await res.json();
      if (!res.ok) {
        setCouponError(data.error?.message || 'Invalid coupon.');
      } else {
        setCreatedOrder((prev: any) => ({
          ...prev,
          coupon_code: data.couponCode,
          discount_paise: data.discountPaise,
          total_paise: data.totalPaise,
        }));
        toast(`Coupon ${data.couponCode} applied!`, 'success');
      }
    } catch {
      setCouponError('Failed to apply coupon.');
    } finally {
      setCouponLoading(false);
    }
  };

  const handleRemoveCoupon = async () => {
    if (!createdOrder) return;
    try {
      const res = await fetch(`/api/orders/${createdOrder.id}/coupon`, { method: 'DELETE' });
      const data = await res.json();
      if (res.ok) {
        setCreatedOrder((prev: any) => ({
          ...prev,
          coupon_code: null,
          discount_paise: 0,
          total_paise: data.totalPaise,
        }));
        setCouponCode('');
        toast('Coupon removed.');
      }
    } catch {
      toast('Failed to remove coupon', 'error');
    }
  };

  const handlePlaceCodOrder = async () => {
    if (!selectedAddressId) {
      toast('Please select or add a delivery address.', 'error');
      return;
    }

    if (serviceability && (!serviceability.serviceable || !serviceability.cod)) {
      toast(
        serviceability.serviceable
          ? 'Cash on Delivery is not available for this pincode.'
          : serviceability.message,
        'error'
      );
      return;
    }

    setSubmitting(true);
    try {
      if (createdOrder) {
        const codRes = await fetch(`/api/orders/${createdOrder.id}/cod`, {
          method: 'POST',
        });
        const codData = await codRes.json();
        if (!codRes.ok) {
          toast(codData.error?.message || 'Failed to place COD order', 'error');
          setSubmitting(false);
          return;
        }
        router.push(`/checkout/success?order=${codData.orderNumber || createdOrder.order_number}`);
        return;
      }

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          addressId: selectedAddressId,
          email: email.trim(),
          paymentMethod: 'COD',
        }),
      });
      const data = await res.json();
      if (res.status === 409) {
        toast('Stock shortage detected. Please update your cart.', 'error');
        router.push('/cart');
        return;
      }
      if (!res.ok) {
        toast(data.error?.message || 'Failed to place COD order', 'error');
        setSubmitting(false);
        return;
      }
      router.push(`/checkout/success?order=${data.order.order_number}`);
    } catch (err: any) {
      toast(err.message || 'Failed to place COD order', 'error');
      setSubmitting(false);
    }
  };

  const handleProceedToPayment = async () => {
    if (!selectedAddressId) {
      toast('Please select or add a delivery address.', 'error');
      return;
    }
    if (serviceability && !serviceability.serviceable) {
      toast(serviceability.message, 'error');
      return;
    }

    let orderToPay = createdOrder;
    if (!orderToPay) {
      setSubmitting(true);
      try {
        const res = await fetch('/api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            addressId: selectedAddressId,
            email: email.trim(),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          toast(data.error?.message || 'Failed to prepare order', 'error');
          setSubmitting(false);
          return;
        }
        orderToPay = data.order;
        setCreatedOrder(data.order);
      } catch {
        toast('Failed to prepare order', 'error');
        setSubmitting(false);
        return;
      }
    }

    // Call payment create API
    try {
      const payRes = await fetch('/api/payments/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: orderToPay.id }),
      });

      const payData = await payRes.json();
      if (!payRes.ok) {
        toast(payData.error?.message || 'Payment initiation failed', 'error');
        setSubmitting(false);
        return;
      }

      // Ensure Razorpay script is loaded dynamically
      if (typeof window !== 'undefined' && !(window as any).Razorpay) {
        await new Promise<void>((resolve) => {
          const script = document.createElement('script');
          script.src = 'https://checkout.razorpay.com/v1/checkout.js';
          script.onload = () => resolve();
          script.onerror = () => resolve();
          document.body.appendChild(script);
        });
      }

      // Open live Razorpay checkout modal
      if (typeof window !== 'undefined' && (window as any).Razorpay) {
        const rzp = new (window as any).Razorpay({
          key: payData.keyId,
          amount: payData.amount,
          currency: 'INR',
          name: 'Barakah Bazaar',
          description: `Order ${orderToPay.order_number}`,
          order_id: payData.razorpayOrderId,
          handler: async (response: any) => {
            // Verify HMAC signature
            const verifyRes = await fetch('/api/payments/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });
            const vData = await verifyRes.json();
            if (vData.ok) {
              router.push(`/checkout/success?order=${orderToPay.order_number}`);
            } else {
              toast(vData.error?.message || 'Signature verification failed.', 'error');
              setSubmitting(false);
            }
          },
          prefill: {
            contact: orderToPay.notify_phone,
            email: orderToPay.notify_email || '',
          },
          theme: {
            color: '#B98725',
          },
          modal: {
            ondismiss: () => {
              setSubmitting(false);
              toast('Payment window closed.', 'info');
            },
          },
        });
        rzp.on('payment.failed', (resp: any) => {
          setSubmitting(false);
          toast(resp?.error?.description || 'Payment failed. Please try again.', 'error');
        });
        rzp.open();
      } else {
        toast('Failed to load payment gateway. Please refresh and try again.', 'error');
        setSubmitting(false);
      }
    } catch (err: any) {
      toast(err.message || 'Payment error', 'error');
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-[900px] mx-auto px-4 py-16 text-center text-xs text-[var(--ink-muted)]">
        Preparing checkout...
      </div>
    );
  }

  const items = cartData?.items || [];
  const handlingFeePaise = createdOrder
    ? (createdOrder.handling_fee_paise ??
        createdOrder.address_snapshot?.delivery_quote?.handling_fee_paise ??
        serviceability?.handlingFeePaise ??
        0)
    : serviceability?.serviceable
    ? (serviceability.handlingFeePaise || 0)
    : 0;
  const currentTotal = createdOrder
    ? createdOrder.total_paise
    : Math.max(0, (cartData?.subtotalPaise || 0) + handlingFeePaise);

  return (
    <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-6 sm:py-10">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />
      <Breadcrumbs items={[{ label: 'Cart', href: '/cart' }, { label: 'Checkout' }]} />

      <h1 className="font-serif text-3xl sm:text-4xl text-[var(--ink)] mt-4 mb-2">
        Checkout
      </h1>
      <Stepper steps={steps} currentStepIndex={createdOrder ? 3 : 0} />

      <div className="space-y-10 mt-8">
        {/* BLOCK 1: Delivery Address */}
        <section className="p-6 border border-[var(--line)] bg-[var(--surface)] rounded-[2px] space-y-4">
          <h2 className="font-serif text-xl text-[var(--ink)] m-0">1. Delivery Address</h2>

          {!showNewAddressForm && addresses.length > 0 ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {addresses.map((a) => (
                  <label
                    key={a.id}
                    className={`p-4 border rounded-[2px] block cursor-pointer transition-colors ${
                      selectedAddressId === a.id
                        ? 'border-[var(--ink)] bg-[var(--bg)]'
                        : 'border-[var(--line)] hover:border-[var(--ink-muted)]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="selectedAddress"
                      value={a.id}
                      checked={selectedAddressId === a.id}
                      onChange={() => {
                        if (a.id !== selectedAddressId) {
                          setSelectedAddressId(a.id);
                          setCreatedOrder(null);
                        }
                      }}
                      className="sr-only"
                    />
                    <span className="font-semibold text-sm block">{a.name}</span>
                    <span className="text-xs text-[var(--ink-muted)] block mt-1">
                      {a.line1}{a.line2 ? `, ${a.line2}` : ''}
                    </span>
                    <span className="text-xs text-[var(--ink-muted)] block">
                      {a.city}, {a.state} - {a.pincode}
                    </span>
                    <span className="text-xs text-[var(--ink-muted)] block mt-1">
                      Phone: {a.phone}
                    </span>
                    <div className="pt-2 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[var(--ink-muted)]">
                        Pin: {Number(a.latitude).toFixed(4)}, {Number(a.longitude).toFixed(4)}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          void handleDeleteAddress(a.id);
                        }}
                        className="text-[11px] font-medium text-[var(--danger)] underline cursor-pointer bg-transparent border-0 p-0"
                      >
                        Remove
                      </button>
                    </div>
                  </label>
                ))}
              </div>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setShowNewAddressForm(true)}
              >
                + Add Another Address
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSaveAddress} className="space-y-4 pt-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Full Name" required>
                  <Input
                    value={addrName}
                    onChange={(e) => setAddrName(e.target.value)}
                    placeholder="Recipient's name"
                    required
                  />
                </Field>

                <Field label="Contact Phone" required>
                  <Input
                    type="tel"
                    value={addrPhone}
                    onChange={(e) => setAddrPhone(e.target.value)}
                    placeholder="10-digit mobile"
                    required
                  />
                </Field>
              </div>

              <AddressMapPicker value={address} onChange={setAddress}>
                <Field label="Address Line 2 (Optional)" htmlFor="address-line2">
                  <Input
                    id="address-line2"
                    autoComplete="address-line2"
                    value={addrLine2}
                    onChange={(e) => setAddrLine2(e.target.value)}
                    placeholder="Apartment, Suite, Unit"
                  />
                </Field>
              </AddressMapPicker>

              <div className="flex gap-3 pt-2">
                <Button type="submit" variant="primary" size="md">
                  Save Address &amp; Use
                </Button>
                {addresses.length > 0 && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    onClick={() => setShowNewAddressForm(false)}
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </form>
          )}

          {/* Shadowfax Serviceability Check Banner */}
          {(checkingServiceability || serviceability) && (
            <div
              className={`p-3.5 rounded-[2px] border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                checkingServiceability
                  ? 'bg-[var(--bg)] border-[var(--line)] text-[var(--ink-muted)]'
                  : serviceability?.serviceable
                  ? 'bg-emerald-50/60 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50/70 border-rose-200 text-rose-900'
              }`}
            >
              {checkingServiceability ? (
                <span>Calculating Shadowfax delivery &amp; handling fee for pincode {activePincode}...</span>
              ) : serviceability ? (
                <>
                  <div>
                    <span className="font-semibold block">{serviceability.message}</span>
                    <span className="text-[11px] opacity-80">
                      Route: {serviceability.pickupPincode || '560068'} &rarr; {serviceability.pincode}
                      {serviceability.weightKg ? ` • Weight: ${serviceability.weightKg} kg` : ''}
                      {serviceability.estimatedDays ? ` • Est. Delivery: ${serviceability.estimatedDays} business days` : ''}
                    </span>
                  </div>
                  {serviceability.serviceable && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0 text-[11px] font-semibold">
                      {typeof serviceability.handlingFeePaise === 'number' && (
                        <span className="px-2 py-0.5 rounded bg-white border border-emerald-200 text-emerald-900 tabular-nums">
                          Handling Fee: {formatINR(serviceability.handlingFeePaise)}
                        </span>
                      )}
                      {serviceability.prepaid && (
                        <span className="px-2 py-0.5 rounded bg-white border border-emerald-200 text-emerald-800">
                          Prepaid Supported
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded bg-white border border-emerald-200 text-emerald-800">
                        {serviceability.cod ? 'COD Available' : 'Prepaid Only'}
                      </span>
                    </div>
                  )}
                </>
              ) : null}
            </div>
          )}
        </section>

        {/* BLOCK 2: Contact Email */}
        <section className="p-6 border border-[var(--line)] bg-[var(--surface)] rounded-[2px] space-y-3">
          <h2 className="font-serif text-xl text-[var(--ink)] m-0">2. Contact Email (Optional)</h2>
          <p className="text-xs text-[var(--ink-muted)] m-0">
            Order updates and invoices will be sent to this email address in addition to SMS/WhatsApp notifications.
          </p>
          <div className="max-w-md pt-1">
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. fatima@example.com"
            />
          </div>
        </section>

        {/* BLOCK 3: Order Review & Coupon */}
        <section className="p-6 border border-[var(--line)] bg-[var(--surface)] rounded-[2px] space-y-5">
          <h2 className="font-serif text-xl text-[var(--ink)] m-0">3. Order Review</h2>

          <div className="divide-y divide-[var(--line)] border-y border-[var(--line)]">
            {items.map((it: any) => (
              <div key={it.id} className="py-3 flex justify-between items-center text-xs">
                <div>
                  <span className="font-semibold text-sm text-[var(--ink)] block">{it.productName}</span>
                  <span className="text-[var(--ink-muted)]">{it.variantLabel} &times; {it.qty}</span>
                </div>
                <span className="font-semibold tabular-nums text-sm">
                  {formatINR(it.unitPricePaise * it.qty)}
                </span>
              </div>
            ))}
          </div>

          {/* Coupon Input */}
          <div className="pt-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)] block mb-2">
              Apply Coupon Code
            </span>
            {createdOrder?.coupon_code ? (
              <div className="flex items-center justify-between p-3 bg-[var(--bg)] border border-[var(--line)] rounded-[2px]">
                <span className="text-xs font-semibold text-[var(--success)]">
                  Coupon {createdOrder.coupon_code} applied (-{formatINR(createdOrder.discount_paise)})
                </span>
                <button
                  type="button"
                  onClick={handleRemoveCoupon}
                  className="text-xs text-[var(--danger)] underline cursor-pointer"
                >
                  Remove
                </button>
              </div>
            ) : (
              <form onSubmit={handleApplyCoupon} className="flex gap-2 max-w-md">
                <Input
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="Enter code"
                  className="uppercase text-xs"
                />
                <Button type="submit" variant="secondary" size="md" loading={couponLoading}>
                  Apply
                </Button>
              </form>
            )}
            {couponError && (
              <span className="text-xs text-[var(--danger)] block mt-1">{couponError}</span>
            )}
          </div>

          {/* Totals */}
          <div className="space-y-2 pt-4 border-t border-[var(--line)] text-xs">
            <div className="flex justify-between text-[var(--ink-muted)]">
              <span>Subtotal</span>
              <span className="tabular-nums font-medium text-[var(--ink)]">
                {formatINR(cartData?.subtotalPaise || 0)}
              </span>
            </div>

            <div className="flex justify-between items-start gap-4 text-[var(--ink-muted)]">
              <div>
                <span>Handling Fee (Shadowfax Delivery)</span>
                {serviceability?.serviceable && (
                  <span className="block text-[10.5px] opacity-80">
                    {serviceability.pickupPincode || '560068'} &rarr; {serviceability.pincode}
                    {serviceability.weightKg ? ` • ${serviceability.weightKg} kg` : ''}
                    {serviceability.zone ? ` • Zone ${serviceability.zone}` : ''}
                    {serviceability.waived
                      ? ` • ${serviceability.waivedReason || 'Free delivery'}`
                      : typeof serviceability.shippingRatePaise === 'number' &&
                        typeof serviceability.gstPaise === 'number'
                      ? ` (${formatINR(serviceability.shippingRatePaise)} + ${formatINR(serviceability.gstPaise)} GST)`
                      : ''}
                  </span>
                )}
              </div>
              <span className="tabular-nums font-medium text-[var(--ink)] shrink-0">
                {checkingServiceability ? (
                  'Calculating...'
                ) : serviceability?.serviceable &&
                  serviceability?.waived &&
                  handlingFeePaise === 0 ? (
                  <span className="inline-flex items-center gap-1.5">
                    {typeof serviceability.quotedHandlingFeePaise === 'number' &&
                      serviceability.quotedHandlingFeePaise > 0 && (
                        <span className="line-through text-[var(--ink-muted)] opacity-60 text-xs">
                          {formatINR(serviceability.quotedHandlingFeePaise)}
                        </span>
                      )}
                    <span className="text-[var(--success)] font-semibold">FREE</span>
                  </span>
                ) : handlingFeePaise > 0 ? (
                  formatINR(handlingFeePaise)
                ) : activePincode ? (
                  'Calculated at address'
                ) : (
                  'Select address'
                )}
              </span>
            </div>

            {createdOrder?.discount_paise > 0 && (
              <div className="flex justify-between text-[var(--success)] font-medium">
                <span>Coupon Discount ({createdOrder.coupon_code})</span>
                <span className="tabular-nums">-{formatINR(createdOrder.discount_paise)}</span>
              </div>
            )}

            <div className="flex justify-between text-base font-semibold text-[var(--ink)] pt-2 border-t border-[var(--line)]">
              <span>Total Payable</span>
              <span className="tabular-nums font-serif text-xl">{formatINR(currentTotal)}</span>
            </div>
            <p className="text-[11px] text-[var(--ink-muted)] m-0">
              Inclusive of all taxes.
            </p>
          </div>
        </section>

        {/* BLOCK 4: Pay */}
        <section className="p-6 border border-[var(--line)] bg-[var(--surface)] rounded-[2px] space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl text-[var(--ink)] m-0">4. Payment Mode</h2>
            <span className="text-[10px] font-semibold text-[var(--ink)] px-2 py-0.5 rounded-[2px] border border-[var(--line)]">
              SECURE CHECKOUT
            </span>
          </div>

          <p className="text-xs text-[var(--ink-muted)] m-0">
            Choose how you would like to pay for your order:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {/* Online Payment (Razorpay) */}
            <label
              className={`p-4 border rounded-[2px] block cursor-pointer transition-colors ${
                paymentMethod === 'RAZORPAY'
                  ? 'border-[var(--ink)] bg-[var(--bg)]'
                  : 'border-[var(--line)] hover:border-[var(--ink-muted)]'
              }`}
            >
              <input
                type="radio"
                name="paymentMethod"
                value="RAZORPAY"
                checked={paymentMethod === 'RAZORPAY'}
                onChange={() => setPaymentMethod('RAZORPAY')}
                className="sr-only"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm text-[var(--ink)]">
                  Pay Online (Razorpay)
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-[2px]">
                  Instant
                </span>
              </div>
              <span className="text-xs text-[var(--ink-muted)] block mt-1.5">
                UPI QR / Apps, Credit &amp; Debit Cards, NetBanking, Wallets
              </span>
            </label>

            {/* Cash on Delivery (COD) */}
            {(() => {
              const codDisabled = Boolean(
                serviceability && (!serviceability.serviceable || !serviceability.cod)
              );
              return (
                <label
                  className={`p-4 border rounded-[2px] block transition-colors ${
                    codDisabled
                      ? 'border-[var(--line)] bg-[var(--surface-subtle)] opacity-60 cursor-not-allowed'
                      : paymentMethod === 'COD'
                      ? 'border-[var(--ink)] bg-[var(--bg)] cursor-pointer'
                      : 'border-[var(--line)] hover:border-[var(--ink-muted)] cursor-pointer'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="COD"
                    disabled={codDisabled}
                    checked={paymentMethod === 'COD'}
                    onChange={() => !codDisabled && setPaymentMethod('COD')}
                    className="sr-only"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-[var(--ink)]">
                      Cash on Delivery (COD)
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 border rounded-[2px] ${
                        codDisabled
                          ? 'bg-rose-50 text-rose-800 border-rose-200'
                          : 'bg-amber-50 text-amber-900 border-amber-200'
                      }`}
                    >
                      {codDisabled ? 'Unavailable' : 'Pay at Doorstep'}
                    </span>
                  </div>
                  <span className="text-xs text-[var(--ink-muted)] block mt-1.5">
                    {codDisabled
                      ? `Not serviceable for COD at pincode ${activePincode}`
                      : 'Pay in cash or UPI when your order arrives.'}
                  </span>
                </label>
              );
            })()}
          </div>

          {paymentMethod === 'RAZORPAY' ? (
            <Button
              type="button"
              variant="primary"
              size="lg"
              loading={submitting}
              disabled={checkingServiceability}
              onClick={handleProceedToPayment}
              className="w-full sm:w-auto px-10 bg-[var(--ink)] hover:bg-black rounded-[2px] font-medium uppercase tracking-wider text-[var(--bg)] cursor-pointer"
            >
              Pay {formatINR(currentTotal)} via Razorpay
            </Button>
          ) : (
            <Button
              type="button"
              variant="primary"
              size="lg"
              loading={submitting}
              disabled={checkingServiceability}
              onClick={handlePlaceCodOrder}
              className="w-full sm:w-auto px-10 bg-[var(--ink)] hover:bg-black rounded-[2px] font-medium uppercase tracking-wider text-[var(--bg)] cursor-pointer"
            >
              Place COD Order &bull; {formatINR(currentTotal)}
            </Button>
          )}
        </section>
      </div>
    </div>
  );
}
