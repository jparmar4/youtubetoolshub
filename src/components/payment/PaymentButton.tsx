"use client";

import { FaCrown, FaSpinner } from "react-icons/fa";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "@/components/ui/Toast";
import { useUsage } from "@/hooks/useUsage";

interface PaymentButtonProps {
  plan: "monthly" | "yearly";
  className?: string;
}

interface RazorpayOptions {
  key: string;
  subscription_id?: string;
  order_id?: string;
  amount?: number;
  currency?: string;
  name: string;
  description: string;
  handler: (response: RazorpayResponse) => Promise<void>;
  prefill: {
    email: string;
    name: string;
  };
  theme: {
    color: string;
  };
}

interface RazorpayResponse {
  razorpay_payment_id: string;
  razorpay_subscription_id?: string;
  razorpay_order_id?: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
  on?: (event: string, cb: (resp: { error?: { description?: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

export default function PaymentButton({ plan, className = "" }: PaymentButtonProps) {
  const { data: session } = useSession();
  const { refreshUsage } = useUsage();
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const loadRazorpay = () => {
    if (typeof window !== "undefined" && typeof window.Razorpay === "function") {
      return Promise.resolve(true);
    }
    return new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handlePayment = async () => {
    if (!session) {
      router.push(`/sign-in?callbackUrl=${encodeURIComponent(window.location.pathname)}`);
      return;
    }

    setLoading(true);

    try {
      // 1. Prefer Stripe Global Checkout (Cards, Apple Pay, Google Pay, Self-Serve Portal) when configured
      const stripeRes = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      }).catch(() => null);

      if (stripeRes?.ok) {
        const stripeData = (await stripeRes.json().catch(() => null)) as {
          success?: boolean;
          url?: string;
        } | null;
        if (stripeData?.success && stripeData.url) {
          window.location.href = stripeData.url;
          return;
        }
      } else if (stripeRes && stripeRes.status !== 503) {
        const errData = (await stripeRes.json().catch(() => null)) as {
          error?: string;
          fallbackToRazorpay?: boolean;
        } | null;
        if (!errData?.fallbackToRazorpay) {
          toast.error(errData?.error || "Unable to start Stripe checkout. Please try again.");
          setLoading(false);
          return;
        }
      }

      // 2. Seamless fallback to Razorpay USD international checkout
      const res = await loadRazorpay();
      if (!res) {
        toast.error("Checkout SDK failed to load. Please check your connection and retry.");
        setLoading(false);
        return;
      }

      const response = await fetch("/api/create-subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });

      const data = await response.json();

      if (!data.success) {
        toast.error(data.error || "Unable to start USD checkout right now.");
        setLoading(false);
        return;
      }

      const options: RazorpayOptions = {
        key: data.keyId,
        ...(data.mode === "order"
          ? {
              order_id: data.orderId,
              amount: data.amount,
              currency: data.currency || "USD",
            }
          : {
              subscription_id: data.subscriptionId,
            }),
        name: "YouTube Tools Hub",
        description:
          data.description ||
          (plan === "yearly" ? "Pro Yearly ($59.00 USD)" : "Pro Monthly ($6.00 USD)"),
        handler: async function (resp: RazorpayResponse) {
          const verifyRes = await fetch("/api/verify-payment", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              razorpay_payment_id: resp.razorpay_payment_id,
              razorpay_subscription_id: resp.razorpay_subscription_id,
              razorpay_order_id: resp.razorpay_order_id,
              razorpay_signature: resp.razorpay_signature,
            }),
          });

          const verifyData = await verifyRes.json();

          if (verifyData.success) {
            await refreshUsage();
            toast.success("Payment verified! Your Pro account is now active.");
            router.push(
              `/upgrade/success?payment_id=${encodeURIComponent(resp.razorpay_payment_id)}`,
            );
            router.refresh();
          } else {
            toast.error(
              "Payment verification failed: " + (verifyData.error || "Please contact support."),
            );
          }
        },
        prefill: {
          email: session.user?.email || "",
          name: session.user?.name || "",
        },
        theme: {
          color: "#7c3aed",
        },
      };

      const paymentObject = new window.Razorpay(options);
      paymentObject.on?.("payment.failed", (failedResp) => {
        toast.error(
          failedResp?.error?.description ||
            "Card declined or international payment blocked by issuer. Please try another card.",
        );
      });
      paymentObject.open();
    } catch (error) {
      console.error("Payment error:", error);
      toast.error("Something went wrong initializing checkout. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handlePayment}
      disabled={loading}
      className={`cursor-pointer flex items-center justify-center gap-2 bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-700 hover:to-fuchsia-700 text-white py-4 px-8 rounded-xl font-bold text-lg transition-all shadow-xl shadow-purple-600/30 hover:shadow-purple-600/50 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-70 disabled:cursor-not-allowed ${className}`}
    >
      {loading ? (
        <FaSpinner className="w-5 h-5 animate-spin" />
      ) : (
        <FaCrown className="w-5 h-5 mb-0.5" />
      )}
      {plan === "yearly" ? "Get Pro Yearly — $59 USD" : "Get Pro Monthly — $6 USD"}
    </button>
  );
}
