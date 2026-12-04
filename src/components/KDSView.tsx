import React, { useEffect, useMemo, useRef, useState } from 'react';
import { db } from '../firebase';
import { collection, doc, onSnapshot, serverTimestamp, updateDoc } from 'firebase/firestore';
import { DisplayProfile, Order, Settings } from '../types';
import { extractItemModifications, printKitchenTicketOnly } from '../services/printService';
import {
  CheckCircle2,
  ChefHat,
  Clock,
  Printer,
  RotateCcw,
  Volume2,
  VolumeX,
  ArrowLeft,
  UtensilsCrossed,
  ShoppingBag,
  Smartphone,
  Phone,
  AlertTriangle,
  ShieldCheck,
  Globe,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { formatMoney, KioskLanguage } from '../utils/kioskI18n';
import { getDisplayZoomStyle } from '../utils/displayProfiles';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';

interface KDSViewProps {
  settings: Settings;
  displayProfile?: DisplayProfile | null;
  onExitToKiosk: () => void;
  onOpenAdmin: () => void;
}

const KDS_LANG_STORAGE_KEY = 'ek_kds_language';

const KDS_DICT: Record<
  KioskLanguage,
  {
    kitchenDisplay: string;
    liveQueue: string;
    awaitingShort: string;
    activeShort: string;
    readyShort: string;
    tabAwaiting: string;
    tabPreparing: string;
    tabCompleted: string;
    soundOn: string;
    muted: string;
    muteTitle: string;
    enableSoundTitle: string;
    admin: string;
    kiosk: string;
    fullscreenBtn: string;
    exitFullscreenBtn: string;
    fullscreenTitle: string;
    emptyAwaitingTitle: string;
    emptyAwaitingDesc: string;
    emptyPreparingTitle: string;
    emptyPreparingDesc: string;
    emptyReadyTitle: string;
    emptyReadyDesc: string;
    mobilePickup: string;
    totemTakeout: string;
    totemDineIn: string;
    cashierOrder: string;
    takeout: string;
    dineIn: string;
    pickupPrefix: string;
    counter: string;
    verifyPayment: string;
    awaitingPayment: string;
    viaMovesToPreparing: (provider: string) => string;
    tapConfirmOnceReceived: string;
    listeningAutoConfirm: string;
    viaTapConfirm: (provider: string) => string;
    tapOnceConfirmed: string;
    confirmShort: string;
    guest: string;
    notePrefix: string;
    confirmPaymentCta: string;
    priorityLate: string;
    attentionWarn: string;
    reprintKitchenTitle: string;
    markAsReady: string;
    readyTag: string;
    reprintTicket: string;
    returnToPreparing: string;
    toastNewSingle: (tag: string) => string;
    toastNewMulti: (count: number) => string;
    toastMarkedReady: (num: string) => string;
    toastUpdateError: string;
    toastMovedBack: (num: string) => string;
    toastReopenError: string;
    toastPaymentVerified: (num: string) => string;
    toastConfirmPayError: string;
  }
> = {
  en: {
    kitchenDisplay: 'Kitchen Display',
    liveQueue: 'Live Queue',
    awaitingShort: 'awaiting',
    activeShort: 'active',
    readyShort: 'ready',
    tabAwaiting: 'Awaiting Payment',
    tabPreparing: 'Preparing',
    tabCompleted: 'Completed',
    soundOn: 'Sound On',
    muted: 'Muted',
    muteTitle: 'Mute new order alerts',
    enableSoundTitle: 'Enable new order alerts',
    admin: 'Admin',
    kiosk: 'Kiosk',
    fullscreenBtn: 'Fullscreen',
    exitFullscreenBtn: 'Exit Fullscreen',
    fullscreenTitle: 'Toggle Fullscreen (Admin password required to exit)',
    emptyAwaitingTitle: 'No orders awaiting payment',
    emptyAwaitingDesc:
      'Orders pending QR payment or counter confirmation will appear here and move automatically to Preparing once paid.',
    emptyPreparingTitle: 'All caught up',
    emptyPreparingDesc: 'Paid kiosk orders will appear here automatically in real time.',
    emptyReadyTitle: 'No completed orders yet',
    emptyReadyDesc: 'Orders marked as ready will appear here.',
    mobilePickup: 'MOBILE PICKUP',
    totemTakeout: 'TOTEM · TAKEOUT',
    totemDineIn: 'TOTEM · DINE-IN',
    cashierOrder: 'CASHIER',
    takeout: 'TAKEOUT',
    dineIn: 'DINE-IN',
    pickupPrefix: 'PICKUP',
    counter: 'COUNTER',
    verifyPayment: 'VERIFY PAYMENT',
    awaitingPayment: 'AWAITING PAYMENT',
    viaMovesToPreparing: (p) => `Via ${p} · Moves to Preparing when paid`,
    tapConfirmOnceReceived: 'Tap confirm once received',
    listeningAutoConfirm: 'Listening for automatic confirmation...',
    viaTapConfirm: (p) => `Via ${p} · Tap to confirm`,
    tapOnceConfirmed: 'Tap once confirmed',
    confirmShort: 'Confirm',
    guest: 'Guest',
    notePrefix: 'NOTE',
    confirmPaymentCta: 'CONFIRM PAYMENT → PREPARING',
    priorityLate: 'Priority · 15+ min',
    attentionWarn: 'Attention · 10+ min',
    reprintKitchenTitle: 'Reprint Kitchen Ticket (80mm)',
    markAsReady: 'MARK AS READY',
    readyTag: 'READY',
    reprintTicket: 'Reprint Ticket',
    returnToPreparing: 'Return to Preparing',
    toastNewSingle: (tag) => `Order ${tag} paid & moved to Preparing!`,
    toastNewMulti: (n) => `${n} new paid orders in Kitchen!`,
    toastMarkedReady: (num) => `Order ${num} marked as READY`,
    toastUpdateError: 'Could not update order status.',
    toastMovedBack: (num) => `Order ${num} moved back to Preparing`,
    toastReopenError: 'Could not reopen order.',
    toastPaymentVerified: (num) => `Payment verified for Order ${num}!`,
    toastConfirmPayError: 'Could not confirm payment.',
  },
  es: {
    kitchenDisplay: 'Pantalla de Cocina',
    liveQueue: 'Cola en Vivo',
    awaitingShort: 'pendientes',
    activeShort: 'en prep.',
    readyShort: 'listos',
    tabAwaiting: 'Esperando Pago',
    tabPreparing: 'Preparando',
    tabCompleted: 'Completados',
    soundOn: 'Sonido Activo',
    muted: 'Silenciado',
    muteTitle: 'Silenciar alertas de pedidos',
    enableSoundTitle: 'Activar alertas de pedidos',
    admin: 'Admin',
    kiosk: 'Tótem',
    fullscreenBtn: 'Pantalla Completa',
    exitFullscreenBtn: 'Salir',
    fullscreenTitle: 'Alternar Pantalla Completa (requiere contraseña de Admin para salir)',
    emptyAwaitingTitle: 'Sin pedidos esperando pago',
    emptyAwaitingDesc:
      'Los pedidos pendientes de pago QR o en mostrador aparecerán aquí y pasarán automáticamente a Preparando al pagarse.',
    emptyPreparingTitle: 'Todo al día',
    emptyPreparingDesc: 'Los pedidos pagados aparecerán aquí automáticamente en tiempo real.',
    emptyReadyTitle: 'Aún no hay pedidos completados',
    emptyReadyDesc: 'Los pedidos marcados como listos aparecerán aquí.',
    mobilePickup: 'RETIRO MÓVIL',
    totemTakeout: 'TÓTEM · PARA LLEVAR',
    totemDineIn: 'TÓTEM · EN LOCAL',
    cashierOrder: 'CAJA',
    takeout: 'PARA LLEVAR',
    dineIn: 'EN LOCAL',
    pickupPrefix: 'RETIRO',
    counter: 'MOSTRADOR',
    verifyPayment: 'VERIFICAR PAGO',
    awaitingPayment: 'ESPERANDO PAGO',
    viaMovesToPreparing: (p) => `Vía ${p} · Pasa a Preparando al confirmar`,
    tapConfirmOnceReceived: 'Toca confirmar al recibir el pago',
    listeningAutoConfirm: 'Esperando confirmación automática...',
    viaTapConfirm: (p) => `Vía ${p} · Toca para confirmar`,
    tapOnceConfirmed: 'Toca al confirmar',
    confirmShort: 'Confirmar',
    guest: 'Cliente',
    notePrefix: 'NOTA',
    confirmPaymentCta: 'CONFIRMAR PAGO → PREPARANDO',
    priorityLate: 'Prioridad · 15+ min',
    attentionWarn: 'Atención · 10+ min',
    reprintKitchenTitle: 'Reimprimir Comanda (80mm)',
    markAsReady: 'MARCAR COMO LISTO',
    readyTag: 'LISTO',
    reprintTicket: 'Reimprimir Ticket',
    returnToPreparing: 'Volver a Preparando',
    toastNewSingle: (tag) => `¡Pedido ${tag} pagado y enviado a Preparando!`,
    toastNewMulti: (n) => `¡${n} nuevos pedidos pagados en Cocina!`,
    toastMarkedReady: (num) => `Pedido ${num} marcado como LISTO`,
    toastUpdateError: 'No se pudo actualizar el estado del pedido.',
    toastMovedBack: (num) => `Pedido ${num} devuelto a Preparando`,
    toastReopenError: 'No se pudo reabrir el pedido.',
    toastPaymentVerified: (num) => `¡Pago confirmado para el Pedido ${num}!`,
    toastConfirmPayError: 'No se pudo confirmar el pago.',
  },
  pt: {
    kitchenDisplay: 'Tela da Cozinha',
    liveQueue: 'Fila ao Vivo',
    awaitingShort: 'aguardando',
    activeShort: 'preparando',
    readyShort: 'prontos',
    tabAwaiting: 'Aguardando Pagto',
    tabPreparing: 'Preparando',
    tabCompleted: 'Completos',
    soundOn: 'Som Ligado',
    muted: 'Mudo',
    muteTitle: 'Silenciar alertas de novos pedidos',
    enableSoundTitle: 'Ativar alertas de novos pedidos',
    admin: 'Admin',
    kiosk: 'Totem',
    fullscreenBtn: 'Tela Cheia',
    exitFullscreenBtn: 'Sair Tela Cheia',
    fullscreenTitle: 'Expandir para Tela Cheia (requer senha do Admin para sair)',
    emptyAwaitingTitle: 'Nenhum pedido aguardando pagamento',
    emptyAwaitingDesc:
      'Pedidos pendentes de QR Code ou pagamento no balcão aparecerão aqui e irão automaticamente para Preparando assim que pagos.',
    emptyPreparingTitle: 'Tudo em dia',
    emptyPreparingDesc: 'Pedidos pagos aparecerão aqui automaticamente em tempo real.',
    emptyReadyTitle: 'Nenhum pedido completo ainda',
    emptyReadyDesc: 'Pedidos marcados como prontos aparecerão aqui.',
    mobilePickup: 'APP RETIRADA',
    totemTakeout: 'TOTEM · VIAGEM',
    totemDineIn: 'TOTEM · LOCAL',
    cashierOrder: 'CAIXA',
    takeout: 'VIAGEM',
    dineIn: 'LOCAL',
    pickupPrefix: 'RETIRADA',
    counter: 'BALCÃO',
    verifyPayment: 'CONFERIR PAGTO',
    awaitingPayment: 'AGUARDANDO PAGTO',
    viaMovesToPreparing: (p) => `Via ${p} · Vai para Preparando ao confirmar`,
    tapConfirmOnceReceived: 'Toque para confirmar após receber',
    listeningAutoConfirm: 'Aguardando confirmação automática...',
    viaTapConfirm: (p) => `Via ${p} · Toque para confirmar`,
    tapOnceConfirmed: 'Toque após conferir',
    confirmShort: 'Confirmar',
    guest: 'Cliente',
    notePrefix: 'OBS',
    confirmPaymentCta: 'CONFIRMAR PAGTO → PREPARANDO',
    priorityLate: 'Prioridade · 15+ min',
    attentionWarn: 'Atenção · 10+ min',
    reprintKitchenTitle: 'Reimprimir Comanda da Cozinha (80mm)',
    markAsReady: 'MARCAR COMO PRONTO',
    readyTag: 'PRONTO',
    reprintTicket: 'Reimprimir Comanda',
    returnToPreparing: 'Voltar para Preparando',
    toastNewSingle: (tag) => `Pedido ${tag} pago e enviado para Preparando!`,
    toastNewMulti: (n) => `${n} novos pedidos pagos na Cozinha!`,
    toastMarkedReady: (num) => `Pedido ${num} marcado como PRONTO`,
    toastUpdateError: 'Não foi possível atualizar o status do pedido.',
    toastMovedBack: (num) => `Pedido ${num} voltou para Preparando`,
    toastReopenError: 'Não foi possível reabrir o pedido.',
    toastPaymentVerified: (num) => `Pagamento confirmado para o Pedido ${num}!`,
    toastConfirmPayError: 'Não foi possível confirmar o pagamento.',
  },
};

const getOrderTimestampMs = (createdAt: any): number => {
  if (!createdAt) return Date.now();
  if (typeof createdAt.toDate === 'function') return createdAt.toDate().getTime();
  if (typeof createdAt.seconds === 'number') return createdAt.seconds * 1000;
  if (createdAt instanceof Date) return createdAt.getTime();
  const parsed = Date.parse(String(createdAt));
  return isNaN(parsed) ? Date.now() : parsed;
};

const formatElapsed = (ms: number): string => {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

function playSoftOrderChime() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();

    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + startOffset + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + startOffset);
      osc.stop(ctx.currentTime + startOffset + duration);
    };

    playTone(587.33, 0, 0.35);
    playTone(880.0, 0.16, 0.55);
  } catch {
    // Audio playback blocked before user gesture
  }
}

export const KDSView: React.FC<KDSViewProps> = ({
  settings,
  displayProfile,
  onExitToKiosk,
  onOpenAdmin,
}) => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [activeTab, setActiveTab] = useState<'awaiting_payment' | 'preparing' | 'ready'>('preparing');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [nowMs, setNowMs] = useState(Date.now());
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [kdsLang, setKdsLang] = useState<KioskLanguage>(() => {
    try {
      const saved = window.localStorage.getItem(KDS_LANG_STORAGE_KEY);
      if (saved === 'en' || saved === 'es' || saved === 'pt') return saved;
    } catch {
      // ignore
    }
    return settings.language === 'es' || settings.language === 'pt' ? settings.language : 'en';
  });

  const t = KDS_DICT[kdsLang];
  const langRef = useRef<KioskLanguage>(kdsLang);
  useEffect(() => {
    langRef.current = kdsLang;
    try {
      window.localStorage.setItem(KDS_LANG_STORAGE_KEY, kdsLang);
    } catch {
      // ignore
    }
  }, [kdsLang]);

  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const syncFullscreen = () => {
      const docAny = document as Document & { webkitFullscreenElement?: Element | null };
      setIsFullscreen(Boolean(document.fullscreenElement || docAny.webkitFullscreenElement));
    };
    syncFullscreen();
    document.addEventListener('fullscreenchange', syncFullscreen);
    document.addEventListener('webkitfullscreenchange', syncFullscreen as EventListener);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      document.removeEventListener('webkitfullscreenchange', syncFullscreen as EventListener);
    };
  }, []);

  const handleToggleFullscreen = async () => {
    try {
      const docAny = document as Document & {
        webkitFullscreenElement?: Element | null;
        webkitExitFullscreen?: () => Promise<void> | void;
      };
      const el = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void> | void;
      };
      if (document.fullscreenElement || docAny.webkitFullscreenElement) {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (docAny.webkitExitFullscreen) {
          await docAny.webkitExitFullscreen();
        }
      } else {
        if (el.requestFullscreen) {
          await el.requestFullscreen();
        } else if (el.webkitRequestFullscreen) {
          await el.webkitRequestFullscreen();
        }
      }
    } catch (err) {
      console.warn('KDS fullscreen toggle blocked or unsupported:', err);
    }
  };

  const knownPreparingIdsRef = useRef<Set<string>>(new Set());
  const initialLoadDoneRef = useRef(false);

  // Live 1-second timer tick
  useEffect(() => {
    const interval = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  const isOrderPaidForKitchen = (o: Order): boolean => {
    if (o.paymentStatus === 'paid' || o.paymentStatus === 'full') return true;
    if (!o.paymentStatus && o.source === 'kiosk') return true;
    return false;
  };

  const isOrderAwaitingPayment = (o: Order): boolean => {
    if (o.kitchenStatus === 'ready' || o.kitchenStatus === 'completed') return false;
    return (
      o.paymentStatus === 'awaiting_payment' ||
      o.paymentStatus === 'manual_verification' ||
      o.paymentStatus === 'pending' ||
      (!o.paymentStatus && o.source !== 'kiosk')
    );
  };

  // Real-time Firestore listener
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'pedidos'),
      (snapshot) => {
        const fetched = snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as Order));

        const preparingNow = fetched.filter(
          (o) =>
            isOrderPaidForKitchen(o) &&
            o.kitchenStatus !== 'ready' &&
            o.kitchenStatus !== 'completed'
        );

        if (initialLoadDoneRef.current) {
          const newlyPaidOrders = preparingNow.filter(
            (ord) => !knownPreparingIdsRef.current.has(ord.id)
          );
          if (newlyPaidOrders.length > 0 && soundEnabled) {
            playSoftOrderChime();
            const first = newlyPaidOrders[0];
            const tag = first.orderNumber
              ? `#${first.orderNumber}`
              : `#${first.id.slice(-4).toUpperCase()}`;
            const dict = KDS_DICT[langRef.current];
            toast.info(
              newlyPaidOrders.length === 1
                ? dict.toastNewSingle(tag)
                : dict.toastNewMulti(newlyPaidOrders.length)
            );
          }
        } else {
          initialLoadDoneRef.current = true;
        }

        knownPreparingIdsRef.current = new Set(preparingNow.map((o) => o.id));
        setOrders(fetched);
      },
      (err) => {
        console.error('[KDS] Firestore listener error:', err);
      }
    );

    return () => unsub();
  }, [soundEnabled]);

  const awaitingPaymentOrders = useMemo(() => {
    return orders
      .filter((o) => isOrderAwaitingPayment(o))
      .sort((a, b) => getOrderTimestampMs(a.createdAt) - getOrderTimestampMs(b.createdAt));
  }, [orders]);

  const preparingOrders = useMemo(() => {
    return orders
      .filter(
        (o) =>
          isOrderPaidForKitchen(o) &&
          o.kitchenStatus !== 'ready' &&
          o.kitchenStatus !== 'completed'
      )
      .sort(
        (a, b) =>
          getOrderTimestampMs(a.paymentConfirmedAt || a.createdAt) -
          getOrderTimestampMs(b.paymentConfirmedAt || b.createdAt)
      );
  }, [orders]);

  const readyOrders = useMemo(() => {
    return orders
      .filter(
        (o) =>
          (o.kitchenStatus === 'ready' || o.kitchenStatus === 'completed') &&
          (isOrderPaidForKitchen(o) || o.paymentStatus === 'half')
      )
      .sort(
        (a, b) =>
          getOrderTimestampMs(b.readyAt || b.createdAt) -
          getOrderTimestampMs(a.readyAt || a.createdAt)
      );
  }, [orders]);

  const markAsReady = async (order: Order) => {
    setUpdatingId(order.id);
    try {
      await updateDoc(doc(db, 'pedidos', order.id), {
        kitchenStatus: 'ready',
        readyAt: serverTimestamp(),
      });
      const num = `#${order.orderNumber || order.id.slice(-4).toUpperCase()}`;
      toast.success(t.toastMarkedReady(num));
    } catch (err) {
      console.error('[KDS] Error updating status:', err);
      toast.error(t.toastUpdateError);
    } finally {
      setUpdatingId(null);
    }
  };

  const reopenToPreparing = async (order: Order) => {
    setUpdatingId(order.id);
    try {
      await updateDoc(doc(db, 'pedidos', order.id), {
        kitchenStatus: 'preparing',
      });
      const num = `#${order.orderNumber || order.id.slice(-4).toUpperCase()}`;
      toast.info(t.toastMovedBack(num));
    } catch (err) {
      console.error('[KDS] Error reopening order:', err);
      toast.error(t.toastReopenError);
    } finally {
      setUpdatingId(null);
    }
  };

  const confirmPaymentManually = async (order: Order) => {
    setUpdatingId(order.id);
    try {
      await updateDoc(doc(db, 'pedidos', order.id), {
        paymentStatus: 'paid',
        paymentConfirmedAt: serverTimestamp(),
      });
      const num = `#${order.orderNumber || order.id.slice(-4).toUpperCase()}`;
      toast.success(t.toastPaymentVerified(num));
    } catch (err) {
      console.error('[KDS] Error verifying payment:', err);
      toast.error(t.toastConfirmPayError);
    } finally {
      setUpdatingId(null);
    }
  };

  const primaryColor = settings.primaryColor || '#865d39';
  const zoomStyle = getDisplayZoomStyle(displayProfile || null);

  const gridColsClass = useMemo(() => {
    const cols = displayProfile?.columns;
    if (cols === 1) return 'grid-cols-1';
    if (cols === 2) return 'grid-cols-1 md:grid-cols-2';
    if (cols === 3) return 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3';
    if (cols === 4) return 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4';
    return 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4';
  }, [displayProfile?.columns]);

  const getProviderBadge = (provider?: Order['paymentProvider']): string => {
    if (provider === 'venmo') return 'VENMO';
    if (provider === 'paypal') return 'PAYPAL';
    if (provider === 'cashapp') return 'CASH APP';
    if (provider === 'zelle') return 'ZELLE';
    if (provider === 'pix') return 'PIX';
    if (provider === 'counter') return t.counter;
    return '';
  };

  return (
    <div
      className="min-h-screen w-full bg-[#141312] text-[#F5F2ED] flex flex-col"
      style={{ '--text-color': '#FFFFFF', ...(zoomStyle || {}) } as React.CSSProperties}
    >
      {/* KDS Top Bar */}
      <header className="sticky top-0 z-30 bg-[#1B1917]/95 backdrop-blur-xl border-b border-white/10 px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-md"
            style={{ backgroundColor: primaryColor }}
          >
            <ChefHat size={22} />
          </div>
          <div className="min-w-0">
            <h1 className="font-serif font-extrabold text-xl sm:text-2xl tracking-tight text-white! truncate">
              {settings.brandName || 'Easy Kioski'} · {t.kitchenDisplay}
            </h1>
            <div className="text-xs text-stone-400 flex items-center gap-2 flex-wrap">
              <span>{t.liveQueue}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums text-amber-300 font-semibold">
                {awaitingPaymentOrders.length} {t.awaitingShort}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {preparingOrders.length} {t.activeShort}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {readyOrders.length} {t.readyShort}
              </span>
            </div>
          </div>
        </div>

        {/* Filter Segmented Control */}
        <div className="flex items-center gap-1 p-1 bg-white/8 rounded-2xl border border-white/10">
          <button
            type="button"
            onClick={() => setActiveTab('awaiting_payment')}
            className={`min-h-[42px] px-4 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-2 ${
              activeTab === 'awaiting_payment'
                ? 'bg-amber-400 text-stone-950 shadow-sm'
                : 'text-stone-300 hover:text-white'
            }`}
          >
            {awaitingPaymentOrders.length > 0 && activeTab !== 'awaiting_payment' && (
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            )}
            <span>
              {t.tabAwaiting} ({awaitingPaymentOrders.length})
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('preparing')}
            className={`min-h-[42px] px-4 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'preparing'
                ? 'bg-[#FAF7F2] text-stone-950 shadow-sm'
                : 'text-stone-300 hover:text-white'
            }`}
          >
            {t.tabPreparing} ({preparingOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ready')}
            className={`min-h-[42px] px-4 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'ready'
                ? 'bg-[#FAF7F2] text-stone-950 shadow-sm'
                : 'text-stone-300 hover:text-white'
            }`}
          >
            {t.tabCompleted} ({readyOrders.length})
          </button>
        </div>

        {/* Utility Actions + 3-Language Switcher */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-0.5 p-1 rounded-xl bg-white/8 border border-white/10">
            <Globe size={13} className="text-stone-400 ml-1.5 mr-1 hidden sm:block" />
            {(['en', 'es', 'pt'] as const).map((lang) => {
              const active = kdsLang === lang;
              return (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setKdsLang(lang)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                    active ? 'text-white shadow-sm' : 'text-stone-400 hover:text-white'
                  }`}
                  style={active ? { backgroundColor: primaryColor } : undefined}
                >
                  {lang.toUpperCase()}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            title={t.fullscreenTitle}
            className="min-h-[42px] px-3.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-xs font-bold text-stone-200 flex items-center gap-2 transition-all cursor-pointer active:scale-95"
          >
            {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            <span className="hidden sm:inline">
              {isFullscreen ? t.exitFullscreenBtn : t.fullscreenBtn}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !soundEnabled;
              setSoundEnabled(next);
              if (next) playSoftOrderChime();
            }}
            className="min-h-[42px] px-3.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-xs font-bold text-stone-200 flex items-center gap-2 transition-all cursor-pointer"
            title={soundEnabled ? t.muteTitle : t.enableSoundTitle}
          >
            {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} className="text-stone-400" />}
            <span className="hidden sm:inline">{soundEnabled ? t.soundOn : t.muted}</span>
          </button>

          <button
            type="button"
            onClick={onOpenAdmin}
            className="min-h-[42px] px-3.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-xs font-bold text-stone-200 transition-all cursor-pointer whitespace-nowrap"
          >
            {t.admin}
          </button>

          <button
            type="button"
            onClick={onExitToKiosk}
            className="min-h-[42px] px-3.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 text-xs font-bold text-stone-200 flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft size={15} />
            <span>{t.kiosk}</span>
          </button>
        </div>
      </header>

      {/* Main Orders Grid */}
      <main className="flex-grow p-4 sm:p-8 max-w-[1600px] w-full mx-auto">
        {activeTab === 'awaiting_payment' ? (
          awaitingPaymentOrders.length === 0 ? (
            <div className="min-h-[60vh] flex flex-col items-center justify-center text-center space-y-4">
              <div className="w-20 h-20 rounded-3xl bg-white/6 border border-white/10 flex items-center justify-center text-stone-400">
                <Clock size={36} />
              </div>
              <div className="space-y-1">
                <h2 className="text-2xl font-serif font-bold text-white!">{t.emptyAwaitingTitle}</h2>
                <p className="text-sm text-stone-400 max-w-sm">{t.emptyAwaitingDesc}</p>
              </div>
            </div>
          ) : (
            <div className={`grid ${gridColsClass} gap-5 items-start`}>
              <AnimatePresence>
                {awaitingPaymentOrders.map((order) => {
                  const elapsedMs = Math.max(0, nowMs - getOrderTimestampMs(order.createdAt));
                  const orderDisplayNum = order.orderNumber
                    ? `#${order.orderNumber}`
                    : `#${order.id.slice(-4).toUpperCase()}`;
                  const isMobilePickup =
                    order.orderSource === 'mobile_pickup' ||
                    (order.source === 'online' && order.deliveryType === 'pickup');
                  const pickupTimeDisplay =
                    order.pickupSchedule ||
                    order.scheduledTime ||
                    (order.pickupTime
                      ? order.pickupDate
                        ? `${order.pickupDate} ${order.pickupTime}`
                        : order.pickupTime
                      : order.pickupType === 'asap'
                        ? `ASAP (~${settings.defaultPrepMinutes || 25} MIN)`
                        : '');
                  const currency = settings.currency || 'USD';
                  const providerBadge = getProviderBadge(order.paymentProvider);
                  const isManualVerification = order.paymentStatus === 'manual_verification';

                  return (
                    <motion.article
                      key={order.id}
                      layout
                      initial={{ opacity: 0, y: 16, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.94 }}
                      className="bg-[#201E1C] rounded-3xl border border-amber-400/75 ring-1 ring-amber-400/20 shadow-2xl overflow-hidden flex flex-col"
                    >
                      {/* Channel Badge Strip */}
                      <div
                        className={`px-5 py-2 flex items-center justify-between gap-2 text-[11px] font-black uppercase tracking-widest border-b ${
                          isMobilePickup
                            ? 'bg-sky-500/20 text-sky-200 border-sky-400/30'
                            : 'bg-white/[0.04] text-stone-300 border-white/10'
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          {isMobilePickup ? (
                            <>
                              <Smartphone size={13} className="text-sky-300" />
                              {t.mobilePickup}
                            </>
                          ) : order.orderType === 'takeout' ? (
                            <>
                              <ShoppingBag size={13} />
                              {order.orderSource === 'cashier' ? `${t.cashierOrder} · ${t.takeout}` : t.totemTakeout}
                            </>
                          ) : (
                            <>
                              <UtensilsCrossed size={13} />
                              {order.orderSource === 'cashier' ? `${t.cashierOrder} · ${t.dineIn}` : t.totemDineIn}
                            </>
                          )}
                        </span>
                        {isMobilePickup && pickupTimeDisplay ? (
                          <span className="px-2 py-0.5 rounded-md bg-sky-400/25 text-white font-black tracking-wide">
                            {t.pickupPrefix}: {pickupTimeDisplay.toUpperCase()}
                          </span>
                        ) : providerBadge ? (
                          <span className="px-2 py-0.5 rounded-md bg-white/10 text-stone-200 font-black tracking-wide">
                            {providerBadge}
                          </span>
                        ) : null}
                      </div>

                      {/* Awaiting Payment Status Banner */}
                      <div className="px-4 py-3 bg-amber-400 text-stone-950 flex items-center justify-between gap-3 border-b border-amber-500">
                        <div className="flex items-center gap-2 min-w-0">
                          <AlertTriangle size={18} className="shrink-0" />
                          <div className="leading-tight min-w-0">
                            <div className="text-xs font-black uppercase tracking-wider truncate">
                              {isManualVerification ? t.verifyPayment : t.awaitingPayment} ({formatMoney(order.total, currency)})
                            </div>
                            <div className="text-[10px] font-bold opacity-85 truncate">
                              {isManualVerification
                                ? providerBadge
                                  ? t.viaMovesToPreparing(providerBadge)
                                  : t.tapConfirmOnceReceived
                                : t.listeningAutoConfirm}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Ticket Top Header */}
                      <div className="p-5 pb-4 border-b border-white/10 flex items-start justify-between gap-3 bg-white/[0.02]">
                        <div>
                          <div className="flex items-baseline gap-2.5">
                            <span className="text-4xl font-serif font-black tracking-tight tabular-nums text-white">
                              {orderDisplayNum}
                            </span>
                            {!isMobilePickup && (
                              <span className="text-xs font-bold uppercase tracking-wider text-stone-300 flex items-center gap-1">
                                {order.orderType === 'takeout' ? (
                                  <>
                                    <ShoppingBag size={13} /> {t.takeout}
                                  </>
                                ) : (
                                  <>
                                    <UtensilsCrossed size={13} /> {t.dineIn}
                                  </>
                                )}
                              </span>
                            )}
                          </div>
                          <div className="text-base font-bold text-[#FAF7F2] mt-1">
                            {order.customerName || t.guest}
                            {order.tableOrPager ? ` · ${order.tableOrPager}` : ''}
                          </div>
                          {isMobilePickup && order.phone && (
                            <div className="text-xs font-bold text-sky-300 mt-1 flex items-center gap-1.5">
                              <Phone size={12} />
                              <span>{order.phone}</span>
                            </div>
                          )}
                        </div>

                        <div className="px-3 py-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-200 text-sm font-mono font-black tabular-nums flex items-center gap-1.5">
                          <Clock size={14} />
                          <span>{formatElapsed(elapsedMs)}</span>
                        </div>
                      </div>

                      {/* Order Items */}
                      <div className="p-5 space-y-3.5 flex-grow">
                        {(order.items || []).map((item, idx) => {
                          const mods = extractItemModifications(item);
                          return (
                            <div
                              key={idx}
                              className="pb-3 border-b border-white/8 last:border-b-0 last:pb-0 space-y-1.5"
                            >
                              <div className="flex items-start gap-2.5 text-lg font-bold leading-snug text-white">
                                <span
                                  className="px-2 py-0.5 rounded-lg text-sm font-black tabular-nums shrink-0 mt-0.5"
                                  style={{ backgroundColor: primaryColor, color: '#ffffff' }}
                                >
                                  {item.quantity}x
                                </span>
                                <span>{item.title}</span>
                              </div>
                              {mods.length > 0 && (
                                <div className="pl-9 space-y-1">
                                  {mods.map((mod, mIdx) => (
                                    <div
                                      key={mIdx}
                                      className={`text-xs font-extrabold uppercase tracking-wide ${
                                        mod.startsWith('NO ') ? 'text-rose-300' : 'text-amber-300'
                                      }`}
                                    >
                                      » {mod}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}

                        {order.observation && order.observation.trim() && (
                          <div className="mt-3 p-3 rounded-2xl bg-amber-500/15 border border-amber-400/35 text-amber-200 text-xs font-bold uppercase tracking-wide">
                            {t.notePrefix}: {order.observation.trim()}
                          </div>
                        )}
                      </div>

                      {/* Action Footer: Confirm Payment -> auto-migrates to Preparing */}
                      <div className="p-4 pt-0 flex items-center gap-2.5">
                        <button
                          type="button"
                          disabled={updatingId === order.id}
                          onClick={() => confirmPaymentManually(order)}
                          className="flex-1 min-h-[54px] rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-stone-950 font-extrabold text-sm tracking-wider uppercase shadow-lg flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                        >
                          <ShieldCheck size={20} />
                          <span>{t.confirmPaymentCta}</span>
                        </button>
                      </div>
                    </motion.article>
                  );
                })}
              </AnimatePresence>
            </div>
          )
        ) : activeTab === 'preparing' ? (
          preparingOrders.length === 0 ? (
            <div className="min-h-[60vh] flex flex-col items-center justify-center text-center space-y-4">
              <div className="w-20 h-20 rounded-3xl bg-white/6 border border-white/10 flex items-center justify-center text-stone-400">
                <CheckCircle2 size={36} />
              </div>
              <div className="space-y-1">
                <h2 className="text-2xl font-serif font-bold text-white!">{t.emptyPreparingTitle}</h2>
                <p className="text-sm text-stone-400 max-w-sm">{t.emptyPreparingDesc}</p>
              </div>
            </div>
          ) : (
            <div className={`grid ${gridColsClass} gap-5 items-start`}>
              <AnimatePresence>
                {preparingOrders.map((order) => {
                  const elapsedMs = Math.max(0, nowMs - getOrderTimestampMs(order.paymentConfirmedAt || order.createdAt));
                  const elapsedMinutes = elapsedMs / 60000;
                  const isLate = elapsedMinutes >= 15;
                  const isWarning = elapsedMinutes >= 10 && elapsedMinutes < 15;

                  const timerBg = isLate
                    ? 'bg-rose-500/20 text-rose-200 border-rose-500/40'
                    : isWarning
                    ? 'bg-amber-500/20 text-amber-200 border-amber-500/40'
                    : 'bg-emerald-500/15 text-emerald-200 border-emerald-500/30';

                  const cardBorder = isLate
                    ? 'border-rose-500/60'
                    : isWarning
                    ? 'border-amber-500/50'
                    : 'border-white/12';

                  const orderDisplayNum = order.orderNumber
                    ? `#${order.orderNumber}`
                    : `#${order.id.slice(-4).toUpperCase()}`;

                  const isMobilePickup =
                    order.orderSource === 'mobile_pickup' ||
                    (order.source === 'online' && order.deliveryType === 'pickup');
                  const pickupTimeDisplay =
                    order.pickupSchedule ||
                    order.scheduledTime ||
                    (order.pickupTime
                      ? order.pickupDate
                        ? `${order.pickupDate} ${order.pickupTime}`
                        : order.pickupTime
                      : order.pickupType === 'asap'
                        ? `ASAP (~${settings.defaultPrepMinutes || 25} MIN)`
                        : '');

                  const isManualVerification = order.paymentStatus === 'manual_verification';
                  const currency = settings.currency || 'USD';
                  const providerBadge = getProviderBadge(order.paymentProvider);

                  return (
                    <motion.article
                      key={order.id}
                      layout
                      initial={{ opacity: 0, y: 16, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.94 }}
                      className={`bg-[#201E1C] rounded-3xl border ${
                        isManualVerification
                          ? 'border-amber-400/90 ring-2 ring-amber-400/30'
                          : isMobilePickup
                            ? 'border-sky-400/50'
                            : cardBorder
                      } shadow-2xl overflow-hidden flex flex-col`}
                    >
                      {/* Channel Badge Strip */}
                      <div
                        className={`px-5 py-2 flex items-center justify-between gap-2 text-[11px] font-black uppercase tracking-widest border-b ${
                          isMobilePickup
                            ? 'bg-sky-500/20 text-sky-200 border-sky-400/30'
                            : 'bg-white/[0.04] text-stone-300 border-white/10'
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          {isMobilePickup ? (
                            <>
                              <Smartphone size={13} className="text-sky-300" />
                              {t.mobilePickup}
                            </>
                          ) : order.orderType === 'takeout' ? (
                            <>
                              <ShoppingBag size={13} />
                              {order.orderSource === 'cashier' ? `${t.cashierOrder} · ${t.takeout}` : t.totemTakeout}
                            </>
                          ) : (
                            <>
                              <UtensilsCrossed size={13} />
                              {order.orderSource === 'cashier' ? `${t.cashierOrder} · ${t.dineIn}` : t.totemDineIn}
                            </>
                          )}
                        </span>
                        {isMobilePickup && pickupTimeDisplay ? (
                          <span className="px-2 py-0.5 rounded-md bg-sky-400/25 text-white font-black tracking-wide">
                            {t.pickupPrefix}: {pickupTimeDisplay.toUpperCase()}
                          </span>
                        ) : providerBadge ? (
                          <span className="px-2 py-0.5 rounded-md bg-white/10 text-stone-200 font-black tracking-wide">
                            {providerBadge}
                          </span>
                        ) : null}
                      </div>

                      {/* Manual Payment Verification Yellow Alert Bar */}
                      {isManualVerification && (
                        <div className="px-4 py-3 bg-amber-400 text-stone-950 flex items-center justify-between gap-3 border-b border-amber-500">
                          <div className="flex items-center gap-2 min-w-0">
                            <AlertTriangle size={18} className="shrink-0" />
                            <div className="leading-tight min-w-0">
                              <div className="text-xs font-black uppercase tracking-wider truncate">
                                {t.verifyPayment} ({formatMoney(order.total, currency)})
                              </div>
                              <div className="text-[10px] font-bold opacity-85 truncate">
                                {providerBadge ? t.viaTapConfirm(providerBadge) : t.tapOnceConfirmed}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={updatingId === order.id}
                            onClick={() => confirmPaymentManually(order)}
                            className="px-3 py-1.5 rounded-xl bg-stone-950 hover:bg-stone-800 text-amber-300 text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 shrink-0 cursor-pointer active:scale-95 transition-all disabled:opacity-50"
                          >
                            <ShieldCheck size={14} />
                            <span>{t.confirmShort}</span>
                          </button>
                        </div>
                      )}

                      {/* Ticket Top Header */}
                      <div className="p-5 pb-4 border-b border-white/10 flex items-start justify-between gap-3 bg-white/[0.02]">
                        <div>
                          <div className="flex items-baseline gap-2.5">
                            <span className="text-4xl font-serif font-black tracking-tight tabular-nums text-white">
                              {orderDisplayNum}
                            </span>
                            {!isMobilePickup && (
                              <span className="text-xs font-bold uppercase tracking-wider text-stone-300 flex items-center gap-1">
                                {order.orderType === 'takeout' ? (
                                  <>
                                    <ShoppingBag size={13} /> {t.takeout}
                                  </>
                                ) : (
                                  <>
                                    <UtensilsCrossed size={13} /> {t.dineIn}
                                  </>
                                )}
                              </span>
                            )}
                          </div>
                          <div className="text-base font-bold text-[#FAF7F2] mt-1">
                            {order.customerName || t.guest}
                            {order.tableOrPager ? ` · ${order.tableOrPager}` : ''}
                          </div>
                          {isMobilePickup && order.phone && (
                            <div className="text-xs font-bold text-sky-300 mt-1 flex items-center gap-1.5">
                              <Phone size={12} />
                              <span>{order.phone}</span>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-col items-end gap-2">
                          <div
                            className={`px-3 py-1.5 rounded-xl border text-sm font-mono font-black tabular-nums flex items-center gap-1.5 ${timerBg}`}
                          >
                            <Clock size={14} />
                            <span>{formatElapsed(elapsedMs)}</span>
                          </div>
                          {(isLate || isWarning) && (
                            <span className="text-[11px] font-bold text-amber-300">
                              {isLate ? t.priorityLate : t.attentionWarn}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Order Items & Highlighted Modifications */}
                      <div className="p-5 space-y-3.5 flex-grow">
                        {(order.items || []).map((item, idx) => {
                          const mods = extractItemModifications(item);
                          return (
                            <div
                              key={idx}
                              className="pb-3 border-b border-white/8 last:border-b-0 last:pb-0 space-y-1.5"
                            >
                              <div className="flex items-start gap-2.5 text-lg font-bold leading-snug text-white">
                                <span
                                  className="px-2 py-0.5 rounded-lg text-sm font-black tabular-nums shrink-0 mt-0.5"
                                  style={{ backgroundColor: primaryColor, color: '#ffffff' }}
                                >
                                  {item.quantity}x
                                </span>
                                <span>{item.title}</span>
                              </div>

                              {mods.length > 0 && (
                                <div className="pl-9 space-y-1">
                                  {mods.map((mod, mIdx) => (
                                    <div
                                      key={mIdx}
                                      className={`text-xs font-extrabold uppercase tracking-wide ${
                                        mod.startsWith('NO ')
                                          ? 'text-rose-300'
                                          : 'text-amber-300'
                                      }`}
                                    >
                                      » {mod}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}

                        {order.observation && order.observation.trim() && (
                          <div className="mt-3 p-3 rounded-2xl bg-amber-500/15 border border-amber-400/35 text-amber-200 text-xs font-bold uppercase tracking-wide">
                            {t.notePrefix}: {order.observation.trim()}
                          </div>
                        )}
                      </div>

                      {/* Action Footer */}
                      <div className="p-4 pt-0 flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => printKitchenTicketOnly(order, settings)}
                          className="min-h-[54px] w-14 rounded-2xl bg-white/8 hover:bg-white/15 border border-white/10 flex items-center justify-center text-stone-200 transition-all cursor-pointer shrink-0"
                          title={t.reprintKitchenTitle}
                        >
                          <Printer size={20} />
                        </button>
                        <button
                          type="button"
                          disabled={updatingId === order.id}
                          onClick={() => markAsReady(order)}
                          className="flex-1 min-h-[54px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white font-extrabold text-sm tracking-wider uppercase shadow-lg flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 size={20} />
                          <span>{t.markAsReady}</span>
                        </button>
                      </div>
                    </motion.article>
                  );
                })}
              </AnimatePresence>
            </div>
          )
        ) : (
          /* COMPLETED / READY TAB */
          readyOrders.length === 0 ? (
            <div className="min-h-[55vh] flex flex-col items-center justify-center text-center text-stone-400 space-y-2">
              <p className="text-lg font-serif font-bold text-stone-200">{t.emptyReadyTitle}</p>
              <p className="text-sm">{t.emptyReadyDesc}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {readyOrders.slice(0, 30).map((order) => {
                const orderDisplayNum = order.orderNumber
                  ? `#${order.orderNumber}`
                  : `#${order.id.slice(-4).toUpperCase()}`;
                const isMobilePickup =
                  order.orderSource === 'mobile_pickup' ||
                  (order.source === 'online' && order.deliveryType === 'pickup');
                return (
                  <div
                    key={order.id}
                    className="bg-[#1D1B1A] rounded-3xl border border-white/10 p-5 flex flex-col justify-between gap-4 opacity-90"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <div className="text-2xl font-serif font-black tabular-nums text-emerald-400">
                            {orderDisplayNum} · {t.readyTag}
                          </div>
                          <span
                            className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md ${
                              isMobilePickup
                                ? 'bg-sky-500/20 text-sky-200 border border-sky-400/30'
                                : 'bg-white/10 text-stone-300'
                            }`}
                          >
                            {isMobilePickup
                              ? t.mobilePickup
                              : order.orderType === 'takeout'
                                ? t.totemTakeout
                                : t.totemDineIn}
                          </span>
                        </div>
                        <div className="text-sm font-bold text-stone-200 mt-1">
                          {order.customerName || t.guest}
                          {isMobilePickup && order.scheduledTime ? ` · ${order.scheduledTime}` : ''}
                        </div>
                        {isMobilePickup && order.phone && (
                          <div className="text-xs text-sky-300 font-semibold mt-0.5">{order.phone}</div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => printKitchenTicketOnly(order, settings)}
                        className="w-10 h-10 rounded-xl bg-white/8 hover:bg-white/15 flex items-center justify-center text-stone-300 cursor-pointer"
                        title={t.reprintTicket}
                      >
                        <Printer size={16} />
                      </button>
                    </div>

                    <div className="space-y-1 text-sm text-stone-300">
                      {(order.items || []).map((item, idx) => (
                        <div key={idx}>
                          <span className="font-bold text-white">{item.quantity}x</span> {item.title}
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={updatingId === order.id}
                      onClick={() => reopenToPreparing(order)}
                      className="min-h-[44px] w-full rounded-xl bg-white/8 hover:bg-white/15 text-stone-200 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer"
                    >
                      <RotateCcw size={14} />
                      <span>{t.returnToPreparing}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )
        )}
      </main>
    </div>
  );
};
