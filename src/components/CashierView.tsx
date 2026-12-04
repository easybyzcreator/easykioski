import React, { useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  CartItem,
  Category,
  DisplayProfile,
  Order,
  OrderItem,
  OrderModality,
  Product,
  ProductSize,
  Settings,
  Side,
} from '../types';
import { getBrandTheme } from '../utils/brandTheme';
import { formatMoney, KioskLanguage } from '../utils/kioskI18n';
import { getContrastText } from '../utils/orderUtils';
import { getDisplayZoomStyle } from '../utils/displayProfiles';
import {
  getLocalizedCategoryTitle,
  getLocalizedProduct,
  getLocalizedSideName,
} from '../services/catalogTranslationService';
import { generateNextDailyOrderNumber } from '../services/orderNumberService';
import { printDualOrderReceipts, triggerBrowserIframePrint } from '../services/printService';
import { toast } from 'sonner';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  ChefHat,
  CreditCard,
  Globe,
  Loader2,
  Lock,
  Maximize2,
  Minimize2,
  Minus,
  Monitor,
  Plus,
  Printer,
  QrCode,
  Search,
  Settings as SettingsIcon,
  ShoppingBag,
  Smartphone,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';

type CashierPaymentMethod = 'cash' | 'card' | 'venmo' | 'paypal' | 'cashapp' | 'zelle' | 'pix';

interface CashierViewProps {
  settings: Settings;
  displayProfile?: DisplayProfile | null;
  initialUnlocked?: boolean;
  onExitToKiosk: () => void;
  onOpenAdmin: () => void;
  onOpenKDS: () => void;
}

const CASHIER_LANG_STORAGE_KEY = 'ek_cashier_language';

const CASHIER_DICT: Record<
  KioskLanguage,
  {
    lockTitle: string;
    lockDesc: string;
    lockPlaceholder: string;
    lockButton: string;
    backToKiosk: string;
    toastUnlocked: string;
    toastWrongPass: string;
    badgePos: string;
    subtitle: string;
    searchPlaceholder: string;
    kitchenBtn: string;
    adminBtn: string;
    totemBtn: string;
    fullscreenBtn: string;
    exitFullscreenBtn: string;
    fullscreenTitle: string;
    allCategory: string;
    emptyFilter: string;
    optionsTag: string;
    fromPrefix: string;
    currentOrder: string;
    clearBtn: string;
    backToMenuBtn: string;
    addMoreItemsBtn: string;
    viewCartBtn: string;
    itemAddedToast: (name: string) => string;
    orderRegistered: (num: number | string) => string;
    printTicket: string;
    close: string;
    emptyCartHint: string;
    sizeLabel: string;
    fillingsLabel: string;
    extrasLabel: string;
    withoutLabel: string;
    obsLabel: string;
    eachLabel: string;
    dineIn: string;
    takeout: string;
    customerPlaceholder: string;
    tablePlaceholder: string;
    orderNotePlaceholder: string;
    paymentMethodLabel: string;
    payCard: string;
    payCash: string;
    cashReceivedLabel: string;
    changeDueLabel: string;
    missingPrefix: string;
    markAsPaidLabel: string;
    subtotal: string;
    taxLabel: string;
    total: string;
    submittingOrder: string;
    finalizeAndSend: string;
    registerAwaiting: string;
    selectOptionsHint: string;
    sizeVariationTitle: string;
    fillingsTitle: string;
    sidesExtrasTitle: string;
    freeLabel: string;
    removeIngredientsTitle: string;
    removePrefix: string;
    itemNoteTitle: string;
    itemNotePlaceholder: string;
    addCta: string;
    counterGuestPrefix: string;
    toastNeedFilling: string;
    toastMaxFillings: (max: number) => string;
    toastPaidSent: (num: number) => string;
    toastCreatedAwaiting: (num: number) => string;
    toastOrderError: string;
    toastPrinted: (num: number | string) => string;
    toastPrintError: string;
  }
> = {
  en: {
    lockTitle: 'Store Cashier (POS)',
    lockDesc: 'Enter the Admin password to open the Cashier',
    lockPlaceholder: 'Admin password',
    lockButton: 'Open Cashier',
    backToKiosk: 'Back to Kiosk',
    toastUnlocked: 'Cashier access granted!',
    toastWrongPass: 'Incorrect password.',
    badgePos: 'Cashier / POS',
    subtitle: 'Fast counter order entry synced with Kitchen & History',
    searchPlaceholder: 'Search menu items...',
    kitchenBtn: 'Kitchen (KDS)',
    adminBtn: 'Admin',
    totemBtn: 'Kiosk',
    fullscreenBtn: 'Fullscreen',
    exitFullscreenBtn: 'Exit Fullscreen',
    fullscreenTitle: 'Toggle Fullscreen (ESC to exit)',
    allCategory: 'All',
    emptyFilter: 'No items match your filter.',
    optionsTag: 'Options',
    fromPrefix: 'from ',
    currentOrder: 'Current Order',
    clearBtn: 'Clear',
    backToMenuBtn: 'Back to Menu',
    addMoreItemsBtn: 'Add More Items',
    viewCartBtn: 'View Cart & Checkout',
    itemAddedToast: (name) => `${name} added to order`,
    orderRegistered: (num) => `Order #${num} registered!`,
    printTicket: 'Print Receipt',
    close: 'Close',
    emptyCartHint: 'Tap menu items on the left to build an order.',
    sizeLabel: 'Size',
    fillingsLabel: 'Fillings',
    extrasLabel: 'Extras',
    withoutLabel: 'No',
    obsLabel: 'Note',
    eachLabel: 'each',
    dineIn: 'Dine-In',
    takeout: 'Takeout',
    customerPlaceholder: 'Customer name (optional)',
    tablePlaceholder: 'Table/Pager',
    orderNotePlaceholder: 'General order note (optional)',
    paymentMethodLabel: 'Payment Method',
    payCard: 'Card',
    payCash: 'Cash',
    cashReceivedLabel: 'Amount received:',
    changeDueLabel: 'Change due:',
    missingPrefix: 'Short by',
    markAsPaidLabel: 'Mark as Paid (sends directly to Kitchen)',
    subtotal: 'Subtotal',
    taxLabel: 'Tax',
    total: 'Total',
    submittingOrder: 'Saving Order...',
    finalizeAndSend: 'Finalize & Send to Kitchen',
    registerAwaiting: 'Save (Awaiting Payment)',
    selectOptionsHint: 'Choose options for this item',
    sizeVariationTitle: 'Size / Variation',
    fillingsTitle: 'Fillings',
    sidesExtrasTitle: 'Sides / Extras',
    freeLabel: 'Free',
    removeIngredientsTitle: 'Remove Ingredients (Optional)',
    removePrefix: 'No',
    itemNoteTitle: 'Item Note',
    itemNotePlaceholder: 'e.g. well done, sauce on the side...',
    addCta: 'Add',
    counterGuestPrefix: 'Counter',
    toastNeedFilling: 'Please select at least 1 filling before adding.',
    toastMaxFillings: (max) => `Maximum of ${max} filling(s).`,
    toastPaidSent: (num) => `Order #${num} paid & sent to Kitchen (KDS)!`,
    toastCreatedAwaiting: (num) => `Order #${num} saved (Awaiting Payment)!`,
    toastOrderError: 'Could not save order. Check connection and try again.',
    toastPrinted: (num) => `Receipt #${num} sent to printer!`,
    toastPrintError: 'Error printing receipt.',
  },
  es: {
    lockTitle: 'Caja / Punto de Venta',
    lockDesc: 'Ingresa la contraseña de Admin para abrir la Caja',
    lockPlaceholder: 'Contraseña de administrador',
    lockButton: 'Entrar a Caja',
    backToKiosk: 'Volver al Tótem',
    toastUnlocked: '¡Acceso a Caja concedido!',
    toastWrongPass: 'Contraseña incorrecta.',
    badgePos: 'Caja / PDV',
    subtitle: 'Registro rápido en mostrador integrado con Cocina e Historial',
    searchPlaceholder: 'Buscar producto en el menú...',
    kitchenBtn: 'Cocina (KDS)',
    adminBtn: 'Admin',
    totemBtn: 'Tótem',
    fullscreenBtn: 'Pantalla Completa',
    exitFullscreenBtn: 'Salir',
    fullscreenTitle: 'Alternar Pantalla Completa (ESC para salir)',
    allCategory: 'Todos',
    emptyFilter: 'Ningún producto coincide con el filtro.',
    optionsTag: 'Opciones',
    fromPrefix: 'desde ',
    currentOrder: 'Pedido Actual',
    clearBtn: 'Limpiar',
    backToMenuBtn: 'Volver al Menú',
    addMoreItemsBtn: 'Agregar Más Artículos',
    viewCartBtn: 'Ver Carrito y Finalizar',
    itemAddedToast: (name) => `${name} agregado al pedido`,
    orderRegistered: (num) => `¡Pedido #${num} registrado!`,
    printTicket: 'Imprimir Comanda',
    close: 'Cerrar',
    emptyCartHint: 'Toca los productos a la izquierda para armar el pedido.',
    sizeLabel: 'Tamaño',
    fillingsLabel: 'Rellenos',
    extrasLabel: 'Extras',
    withoutLabel: 'Sin',
    obsLabel: 'Nota',
    eachLabel: 'c/u',
    dineIn: 'Comer Aquí',
    takeout: 'Para Llevar',
    customerPlaceholder: 'Nombre del cliente (opcional)',
    tablePlaceholder: 'Mesa/Beeper',
    orderNotePlaceholder: 'Observación general del pedido (opcional)',
    paymentMethodLabel: 'Método de Pago',
    payCard: 'Tarjeta',
    payCash: 'Efectivo',
    cashReceivedLabel: 'Monto recibido:',
    changeDueLabel: 'Cambio a devolver:',
    missingPrefix: 'Faltan',
    markAsPaidLabel: 'Marcar como Pagado (envía directo a Cocina)',
    subtotal: 'Subtotal',
    taxLabel: 'Impuestos',
    total: 'Total',
    submittingOrder: 'Registrando Pedido...',
    finalizeAndSend: 'Finalizar y Enviar a Cocina',
    registerAwaiting: 'Registrar (Esperando Pago)',
    selectOptionsHint: 'Selecciona las opciones para este artículo',
    sizeVariationTitle: 'Tamaño / Variación',
    fillingsTitle: 'Rellenos',
    sidesExtrasTitle: 'Acompañamientos / Extras',
    freeLabel: 'Gratis',
    removeIngredientsTitle: 'Retirar Ingredientes (Opcional)',
    removePrefix: 'Sin',
    itemNoteTitle: 'Nota del Artículo',
    itemNotePlaceholder: 'Ej: bien cocido, salsa aparte...',
    addCta: 'Agregar',
    counterGuestPrefix: 'Mostrador',
    toastNeedFilling: 'Selecciona al menos 1 relleno antes de agregar.',
    toastMaxFillings: (max) => `Máximo de ${max} relleno(s).`,
    toastPaidSent: (num) => `¡Pedido #${num} pagado y enviado a Cocina (KDS)!`,
    toastCreatedAwaiting: (num) => `¡Pedido #${num} creado (Esperando Pago)!`,
    toastOrderError: 'Error al guardar el pedido. Verifica la conexión e intenta de nuevo.',
    toastPrinted: (num) => `¡Comanda #${num} enviada a la impresora!`,
    toastPrintError: 'Error al imprimir comanda.',
  },
  pt: {
    lockTitle: 'Caixa da Loja (PDV)',
    lockDesc: 'Digite a senha do Painel Admin para abrir o Caixa',
    lockPlaceholder: 'Senha do administrador',
    lockButton: 'Entrar no Caixa',
    backToKiosk: 'Voltar para o Totem',
    toastUnlocked: 'Acesso ao Caixa liberado!',
    toastWrongPass: 'Senha incorreta.',
    badgePos: 'Caixa / PDV',
    subtitle: 'Lançamento rápido de pedidos no balcão integrado à Cozinha e Histórico',
    searchPlaceholder: 'Buscar item no cardápio...',
    kitchenBtn: 'Cozinha (KDS)',
    adminBtn: 'Admin',
    totemBtn: 'Totem',
    fullscreenBtn: 'Tela Cheia',
    exitFullscreenBtn: 'Sair Tela Cheia',
    fullscreenTitle: 'Expandir para Tela Cheia (ESC para sair)',
    allCategory: 'Todos',
    emptyFilter: 'Nenhum item encontrado com esse filtro.',
    optionsTag: 'Opções',
    fromPrefix: 'a partir de ',
    currentOrder: 'Pedido Atual',
    clearBtn: 'Limpar',
    backToMenuBtn: 'Voltar ao Cardápio',
    addMoreItemsBtn: 'Adicionar Mais Itens',
    viewCartBtn: 'Ver Carrinho e Finalizar',
    itemAddedToast: (name) => `${name} adicionado ao pedido`,
    orderRegistered: (num) => `Pedido #${num} registrado!`,
    printTicket: 'Imprimir Comanda',
    close: 'Fechar',
    emptyCartHint: 'Clique nos itens ao lado para montar o pedido.',
    sizeLabel: 'Tamanho',
    fillingsLabel: 'Recheios',
    extrasLabel: 'Extras',
    withoutLabel: 'Sem',
    obsLabel: 'Obs',
    eachLabel: 'cada',
    dineIn: 'Comer no Local',
    takeout: 'Para Viagem',
    customerPlaceholder: 'Nome do cliente (opcional)',
    tablePlaceholder: 'Mesa/Pager',
    orderNotePlaceholder: 'Observação geral do pedido (opcional)',
    paymentMethodLabel: 'Forma de Pagamento',
    payCard: 'Cartão',
    payCash: 'Dinheiro',
    cashReceivedLabel: 'Valor recebido:',
    changeDueLabel: 'Troco a devolver:',
    missingPrefix: 'Faltam',
    markAsPaidLabel: 'Marcar como Pago (envia direto p/ Cozinha)',
    subtotal: 'Subtotal',
    taxLabel: 'Impostos',
    total: 'Total',
    submittingOrder: 'Registrando Pedido...',
    finalizeAndSend: 'Finalizar e Enviar p/ Cozinha',
    registerAwaiting: 'Registrar (Aguardando Pagto)',
    selectOptionsHint: 'Selecione as opções para o pedido',
    sizeVariationTitle: 'Tamanho / Variação',
    fillingsTitle: 'Recheios',
    sidesExtrasTitle: 'Acompanhamentos / Extras',
    freeLabel: 'Grátis',
    removeIngredientsTitle: 'Remover Ingredientes (Opcional)',
    removePrefix: 'Sem',
    itemNoteTitle: 'Observação do Item',
    itemNotePlaceholder: 'Ex: bem passado, molho à parte...',
    addCta: 'Adicionar',
    counterGuestPrefix: 'Balcão',
    toastNeedFilling: 'Selecione pelo menos 1 recheio antes de adicionar.',
    toastMaxFillings: (max) => `Máximo de ${max} recheio(s).`,
    toastPaidSent: (num) => `Pedido #${num} pago e enviado para a Cozinha (KDS)!`,
    toastCreatedAwaiting: (num) => `Pedido #${num} criado (Aguardando Pagamento)!`,
    toastOrderError: 'Erro ao salvar pedido no Caixa. Verifique a conexão e tente novamente.',
    toastPrinted: (num) => `Comanda #${num} enviada para a impressora!`,
    toastPrintError: 'Erro ao imprimir comanda.',
  },
};

const getMaxFillingsForSize = (product: Product, selectedSize?: ProductSize): number => {
  if (selectedSize?.name) {
    const match = selectedSize.name.match(/(\d+)/);
    if (match) {
      const parsed = parseInt(match[1], 10);
      if (parsed > 0 && parsed <= 20) return parsed;
    }
  }
  return Math.max(1, product.maxFillings || 1);
};

export const CashierView: React.FC<CashierViewProps> = ({
  settings,
  displayProfile,
  initialUnlocked = false,
  onExitToKiosk,
  onOpenAdmin,
  onOpenKDS,
}) => {
  const [isUnlocked, setIsUnlocked] = useState(Boolean(initialUnlocked));
  const [passwordInput, setPasswordInput] = useState('');
  const [cashierLang, setCashierLang] = useState<KioskLanguage>(() => {
    try {
      const saved = window.localStorage.getItem(CASHIER_LANG_STORAGE_KEY);
      if (saved === 'en' || saved === 'es' || saved === 'pt') return saved;
    } catch {
      // ignore
    }
    return settings.language === 'es' || settings.language === 'en' ? settings.language : 'pt';
  });

  const t = CASHIER_DICT[cashierLang];

  useEffect(() => {
    try {
      window.localStorage.setItem(CASHIER_LANG_STORAGE_KEY, cashierLang);
    } catch {
      // ignore
    }
  }, [cashierLang]);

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
      console.warn('Cashier fullscreen toggle blocked or unsupported:', err);
    }
  };

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [sides, setSides] = useState<Side[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobilePanel, setMobilePanel] = useState<'menu' | 'cart'>('menu');

  // Active Order / Comanda state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [orderType, setOrderType] = useState<OrderModality>('dine_in');
  const [tableOrPager, setTableOrPager] = useState('');
  const [orderObservation, setOrderObservation] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<CashierPaymentMethod>('card');
  const [markAsPaid, setMarkAsPaid] = useState(true);
  const [cashReceivedInput, setCashReceivedInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lastCreatedOrder, setLastCreatedOrder] = useState<Order | null>(null);
  const [isPrinting, setIsPrinting] = useState(false);

  // Customization modal state
  const [customizingProduct, setCustomizingProduct] = useState<Product | null>(null);
  const [modalSize, setModalSize] = useState<ProductSize | undefined>(undefined);
  const [modalFillings, setModalFillings] = useState<string[]>([]);
  const [modalSides, setModalSides] = useState<Side[]>([]);
  const [modalRemovals, setModalRemovals] = useState<string[]>([]);
  const [modalObs, setModalObs] = useState('');
  const [modalQty, setModalQty] = useState(1);

  const theme = getBrandTheme(settings);
  const primaryColor = theme.primary;
  const primaryContrast = getContrastText(primaryColor);
  const currency = settings.currency || 'USD';
  const taxRate = typeof settings.salesTaxRate === 'number' && !isNaN(settings.salesTaxRate) ? settings.salesTaxRate : 7.75;
  const zoomStyle = getDisplayZoomStyle(displayProfile || null);

  const productGridColsClass = useMemo(() => {
    const cols = displayProfile?.columns;
    if (cols === 2) return 'grid-cols-2';
    if (cols === 3) return 'grid-cols-2 sm:grid-cols-3';
    if (cols === 4) return 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-4';
    return 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-4';
  }, [displayProfile?.columns]);

  useEffect(() => {
    if (initialUnlocked) setIsUnlocked(true);
  }, [initialUnlocked]);

  // Real-time catalog subscriptions
  useEffect(() => {
    if (!isUnlocked) return;
    setLoadingCatalog(true);

    const unsubCats = onSnapshot(
      query(collection(db, 'categorias'), orderBy('order', 'asc')),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() } as Category))
          .filter((c) => c.catalog !== 'catalog_b2b' && c.catalog !== 'b2b');
        setCategories(list);
      }
    );

    const unsubProds = onSnapshot(collection(db, 'produtos'), (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...d.data() } as Product))
        .filter((p) => p.isActive !== false);
      list.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      setProducts(list);
      setLoadingCatalog(false);
    });

    const unsubSides = onSnapshot(collection(db, 'acompanhamentos'), (snap) => {
      setSides(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Side)));
    });

    return () => {
      unsubCats();
      unsubProds();
      unsubSides();
    };
  }, [isUnlocked]);

  const activeCategories = useMemo(() => {
    return categories.filter((cat) =>
      products.some((p) => p.categoryId === cat.id)
    );
  }, [categories, products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategoryId !== 'all' && p.categoryId !== selectedCategoryId) {
        return false;
      }
      if (!q) return true;
      return (
        (p.title || '').toLowerCase().includes(q) ||
        (p.title_pt || '').toLowerCase().includes(q) ||
        (p.title_en || '').toLowerCase().includes(q) ||
        (p.title_es || '').toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q)
      );
    });
  }, [products, selectedCategoryId, searchQuery]);

  const needsCustomization = (product: Product): boolean => {
    const hasValidSizes = Boolean(product.hasSizes && product.sizes && product.sizes.length > 0);
    const hasFillings = Boolean(product.isCustomSandwich && (product.customFillings || '').trim());
    const hasMealOpts = Boolean(
      product.isMeal &&
        ((product.allowedSides && product.allowedSides.length > 0) ||
          (product.ingredients || '').trim())
    );
    return hasValidSizes || hasFillings || hasMealOpts;
  };

  const openCustomizationModal = (product: Product) => {
    setCustomizingProduct(product);
    setModalSize(product.hasSizes && product.sizes?.length ? product.sizes[0] : undefined);
    setModalFillings([]);
    setModalSides([]);
    setModalRemovals([]);
    setModalObs('');
    setModalQty(1);
  };

  const handleProductClick = (product: Product) => {
    setLastCreatedOrder(null);
    if (needsCustomization(product)) {
      openCustomizationModal(product);
      return;
    }

    setCart((prev) => {
      const existing = prev.find(
        (item) =>
          item.productId === product.id &&
          !item.selectedSize &&
          !item.sandwichOptions &&
          !item.mealOptions &&
          !item.observation
      );
      if (existing) {
        return prev.map((item) =>
          item.id === existing.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [
        ...prev,
        {
          id: `${product.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productId: product.id,
          quantity: 1,
        },
      ];
    });
    const localizedAdded = getLocalizedProduct(product, cashierLang);
    toast.success(t.itemAddedToast(localizedAdded.title), { duration: 1500 });
  };

  const handleConfirmCustomizedItem = () => {
    if (!customizingProduct) return;

    const fillingsList = (customizingProduct.customFillings || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const fillingsRequired =
      customizingProduct.isCustomSandwich &&
      fillingsList.length > 0 &&
      customizingProduct.fillingsRequired !== false;

    if (fillingsRequired && modalFillings.length === 0) {
      toast.error(t.toastNeedFilling);
      return;
    }

    const newItem: CartItem = {
      id: `${customizingProduct.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      productId: customizingProduct.id,
      quantity: modalQty,
      ...(modalSize ? { selectedSize: modalSize } : {}),
      ...(modalFillings.length > 0 ? { sandwichOptions: { fillings: modalFillings } } : {}),
      ...(modalSides.length > 0 || modalRemovals.length > 0
        ? { mealOptions: { sides: modalSides, removals: modalRemovals } }
        : {}),
      ...(modalObs.trim() ? { observation: modalObs.trim() } : {}),
    };

    const localizedAdded = getLocalizedProduct(customizingProduct, cashierLang);
    setCart((prev) => [...prev, newItem]);
    setCustomizingProduct(null);
    toast.success(t.itemAddedToast(localizedAdded.title), { duration: 1500 });
  };

  const updateCartQuantity = (cartItemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.id === cartItemId
            ? { ...item, quantity: Math.max(0, item.quantity + delta) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const getCartItemUnitPrice = (item: CartItem): number => {
    const product = products.find((p) => p.id === item.productId);
    const basePrice = item.selectedSize
      ? item.selectedSize.price
      : product?.price && product.price > 0
        ? product.price
        : product?.oldPrice || 0;
    const sidesPrice = item.mealOptions?.sides?.reduce((sum, s) => sum + (s.price || 0), 0) || 0;
    return basePrice + sidesPrice;
  };

  const subtotal = useMemo(() => {
    return cart.reduce((acc, item) => acc + getCartItemUnitPrice(item) * item.quantity, 0);
  }, [cart, products]);

  const taxAmount = useMemo(() => {
    return Math.round(subtotal * (taxRate / 100) * 100) / 100;
  }, [subtotal, taxRate]);

  const grandTotal = useMemo(() => {
    return Math.round((subtotal + taxAmount) * 100) / 100;
  }, [subtotal, taxAmount]);

  const cashReceivedNum = parseFloat(cashReceivedInput.replace(',', '.')) || 0;
  const changeDue = paymentMethod === 'cash' && cashReceivedNum > grandTotal
    ? Math.round((cashReceivedNum - grandTotal) * 100) / 100
    : 0;

  const handleFinalizeOrder = async () => {
    if (cart.length === 0 || isSubmitting) return;
    setIsSubmitting(true);

    try {
      const orderNumber = await generateNextDailyOrderNumber();

      const orderItems: OrderItem[] = cart.map((item) => {
        const product = products.find((p) => p.id === item.productId);
        const unitPrice = getCartItemUnitPrice(item);
        const entry: OrderItem = {
          title: product?.title || 'Item',
          quantity: item.quantity,
          price: unitPrice,
          priceType: product?.priceType || 'fixed',
        };
        if (item.selectedSize) entry.selectedSize = item.selectedSize;
        if (item.sandwichOptions) entry.sandwichOptions = item.sandwichOptions;
        if (item.mealOptions) entry.mealOptions = item.mealOptions;
        if (item.observation) entry.observation = item.observation;
        return entry;
      });

      const cleanCustomer = customerName.trim() || `${t.counterGuestPrefix} #${orderNumber}`;
      const nowIso = new Date().toISOString();

      const orderDocData: Record<string, any> = {
        orderNumber,
        customerName: cleanCustomer,
        orderType,
        tableOrPager: tableOrPager.trim(),
        phone: '',
        address: orderType === 'dine_in' ? 'DINE-IN (CAIXA)' : 'TAKEOUT (CAIXA)',
        deliveryType: 'pickup',
        birthday: '',
        email: '',
        observation: orderObservation.trim(),
        items: orderItems,
        subtotal: Math.round(subtotal * 100) / 100,
        taxRate,
        taxAmount,
        tipAmount: 0,
        total: grandTotal,
        paymentStatus: markAsPaid ? 'paid' : 'awaiting_payment',
        paymentProvider: paymentMethod,
        kitchenStatus: 'preparing',
        source: 'manual',
        orderSource: 'cashier',
        orderLanguage: cashierLang,
        createdAt: serverTimestamp(),
      };

      if (markAsPaid) {
        orderDocData.paymentConfirmedAt = serverTimestamp();
      }

      const docRef = await addDoc(collection(db, 'pedidos'), orderDocData);

      const createdOrder: Order = {
        ...(orderDocData as Order),
        id: docRef.id,
        createdAt: nowIso,
      };

      setLastCreatedOrder(createdOrder);
      setCart([]);
      setCustomerName('');
      setTableOrPager('');
      setOrderObservation('');
      setCashReceivedInput('');

      toast.success(
        markAsPaid ? t.toastPaidSent(orderNumber) : t.toastCreatedAwaiting(orderNumber)
      );
    } catch (err: any) {
      console.error('Erro ao finalizar pedido no Caixa:', err);
      toast.error(t.toastOrderError);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePrintLastOrder = async () => {
    if (!lastCreatedOrder || isPrinting) return;
    setIsPrinting(true);
    try {
      const res = await printDualOrderReceipts(lastCreatedOrder, settings);
      if (res.mode === 'qz-tray') {
        toast.success(t.toastPrinted(lastCreatedOrder.orderNumber || ''));
      } else {
        triggerBrowserIframePrint([res.customerHtml, res.kitchenHtml]);
      }
    } catch (err) {
      console.error('Erro ao imprimir comanda no Caixa:', err);
      toast.error(t.toastPrintError);
    } finally {
      setIsPrinting(false);
    }
  };

  const handleUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const expected = settings.adminPassword || 'admin123';
    if (passwordInput === expected) {
      setIsUnlocked(true);
      setPasswordInput('');
      toast.success(t.toastUnlocked);
    } else {
      toast.error(t.toastWrongPass);
      setPasswordInput('');
    }
  };

  const renderLanguageSwitcher = (darkBg?: boolean) => (
    <div
      className={`flex items-center gap-0.5 p-1 rounded-xl border ${
        darkBg ? 'bg-stone-100 border-stone-200' : 'bg-stone-100 border-stone-200'
      }`}
    >
      <Globe size={13} className="text-stone-500 ml-1 mr-0.5 hidden sm:block" />
      {(['en', 'es', 'pt'] as const).map((lang) => {
        const active = cashierLang === lang;
        return (
          <button
            key={lang}
            type="button"
            onClick={() => setCashierLang(lang)}
            className="px-2 py-1 rounded-lg text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer"
            style={
              active
                ? { backgroundColor: primaryColor, color: primaryContrast }
                : { color: '#57534E' }
            }
          >
            {lang.toUpperCase()}
          </button>
        );
      })}
    </div>
  );

  // Password gate when visiting /cashier directly
  if (!isUnlocked) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-stone-950/90" style={zoomStyle}>
        <div className="w-full max-w-sm rounded-3xl bg-white p-7 shadow-2xl border border-stone-200 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center shadow-md shrink-0"
                style={{ backgroundColor: primaryColor, color: primaryContrast }}
              >
                <Lock size={22} />
              </div>
              <div>
                <h1 className="font-serif font-black text-xl text-stone-900">{t.lockTitle}</h1>
                <p className="text-xs text-stone-500">{t.lockDesc}</p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleToggleFullscreen}
              title={t.fullscreenTitle}
              className="px-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-all"
            >
              {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              <span>{isFullscreen ? t.exitFullscreenBtn : t.fullscreenBtn}</span>
            </button>
            {renderLanguageSwitcher()}
          </div>

          <form onSubmit={handleUnlockSubmit} className="space-y-3">
            <input
              type="password"
              autoFocus
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder={t.lockPlaceholder}
              className="w-full px-4 py-3 rounded-2xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-stone-900/20"
            />
            <button
              type="submit"
              className="w-full py-3 rounded-2xl font-bold text-sm shadow-md cursor-pointer transition-all hover:brightness-110"
              style={{ backgroundColor: primaryColor, color: primaryContrast }}
            >
              {t.lockButton}
            </button>
          </form>

          <button
            type="button"
            onClick={onExitToKiosk}
            className="w-full py-2.5 rounded-xl text-xs font-bold text-stone-500 hover:text-stone-800 hover:bg-stone-100 transition-colors cursor-pointer"
          >
            {t.backToKiosk}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-100 text-stone-900 flex flex-col" style={zoomStyle}>
      {/* Top Cashier Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-stone-200 px-4 py-3 shadow-2xs">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {settings.logo && (
              <img
                src={settings.logo}
                alt="Logo"
                className="w-10 h-10 rounded-full object-cover border-2 shrink-0"
                style={{ borderColor: primaryColor }}
              />
            )}
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-serif font-black text-lg sm:text-xl leading-none text-stone-900">
                  {settings.brandName || 'Easy Kioski'}
                </h1>
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider"
                  style={{ backgroundColor: primaryColor, color: primaryContrast }}
                >
                  {t.badgePos}
                </span>
              </div>
              <p className="text-[11px] text-stone-500 font-medium mt-0.5">{t.subtitle}</p>
            </div>
          </div>

          {/* Search Input */}
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full pl-10 pr-8 py-2 rounded-xl border border-stone-300 bg-stone-50 focus:bg-white text-sm focus:outline-none focus:ring-2 focus:ring-stone-900/15"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X size={15} />
              </button>
            )}
          </div>

          {/* 3-Language Switcher + Fullscreen + Quick Navigation */}
          <div className="flex items-center gap-2 flex-wrap">
            {renderLanguageSwitcher()}

            <button
              type="button"
              onClick={handleToggleFullscreen}
              title={t.fullscreenTitle}
              className="px-3 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
            >
              {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
              <span className="hidden sm:inline">
                {isFullscreen ? t.exitFullscreenBtn : t.fullscreenBtn}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenKDS}
              className="px-3 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <ChefHat size={15} />
              <span className="hidden sm:inline">{t.kitchenBtn}</span>
            </button>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="px-3 py-2 rounded-xl bg-stone-200 hover:bg-stone-300 text-stone-900 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <SettingsIcon size={15} />
              <span className="hidden sm:inline">{t.adminBtn}</span>
            </button>
            <button
              type="button"
              onClick={onExitToKiosk}
              className="px-3 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Monitor size={15} />
              <span className="hidden sm:inline">{t.totemBtn}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main 2-Column POS Workspace (Side-by-side on desktop; Menu-first + Cart toggle on tablets/vertical screens) */}
      <div className="flex-1 max-w-[1600px] w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 pb-24 lg:pb-4">
        {/* LEFT COLUMN: Category Tabs + Product Grid */}
        <div
          className={`lg:col-span-8 flex-col gap-4 min-w-0 ${
            mobilePanel === 'cart' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Category Filter Bar */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedCategoryId('all')}
              className="px-4 py-2 rounded-xl text-xs font-black whitespace-nowrap transition-all cursor-pointer border shrink-0"
              style={
                selectedCategoryId === 'all'
                  ? { backgroundColor: primaryColor, color: primaryContrast, borderColor: primaryColor }
                  : { backgroundColor: '#FFFFFF', color: '#292524', borderColor: '#D6D3D1' }
              }
            >
              {t.allCategory} ({products.length})
            </button>
            {activeCategories.map((cat) => {
              const active = selectedCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className="px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer border shrink-0"
                  style={
                    active
                      ? { backgroundColor: primaryColor, color: primaryContrast, borderColor: primaryColor }
                      : { backgroundColor: '#FFFFFF', color: '#292524', borderColor: '#D6D3D1' }
                  }
                >
                  {getLocalizedCategoryTitle(cat, cashierLang)}
                </button>
              );
            })}
          </div>

          {/* Product Grid */}
          {loadingCatalog ? (
            <div className="flex-1 flex items-center justify-center py-20">
              <Loader2 size={32} className="animate-spin text-stone-400" />
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="p-10 rounded-2xl bg-white border border-stone-200 text-center text-stone-500 text-sm font-medium">
              {t.emptyFilter}
            </div>
          ) : (
            <div className={`grid ${productGridColsClass} gap-3`}>
              {filteredProducts.map((product) => {
                const localized = getLocalizedProduct(product, cashierLang);
                const displayPrice =
                  product.hasSizes && product.sizes?.length
                    ? Math.min(...product.sizes.map((s) => s.price))
                    : product.price || product.oldPrice || 0;
                const inCartQty = cart
                  .filter((c) => c.productId === product.id)
                  .reduce((sum, c) => sum + c.quantity, 0);

                return (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => handleProductClick(product)}
                    className="group relative text-left rounded-2xl bg-white border border-stone-200 hover:border-stone-400 shadow-2xs hover:shadow-md transition-all p-2.5 flex flex-col gap-2 cursor-pointer active:scale-[0.98]"
                  >
                    <div className="relative w-full aspect-square rounded-xl overflow-hidden bg-stone-100">
                      {product.image ? (
                        <img
                          src={product.image}
                          alt={localized.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-stone-300">
                          <ShoppingBag size={28} />
                        </div>
                      )}

                      {inCartQty > 0 && (
                        <span
                          className="absolute top-2 right-2 min-w-[26px] h-[26px] px-1.5 rounded-full text-xs font-black flex items-center justify-center shadow-md"
                          style={{ backgroundColor: primaryColor, color: primaryContrast }}
                        >
                          {inCartQty}
                        </span>
                      )}

                      {needsCustomization(product) && (
                        <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-md bg-black/70 text-white text-[9px] font-bold uppercase tracking-wider">
                          {t.optionsTag}
                        </span>
                      )}
                    </div>

                    <div className="flex-1 flex flex-col justify-between gap-1 px-0.5">
                      <p className="font-serif font-bold text-sm leading-snug text-stone-900 line-clamp-2">
                        {localized.title}
                      </p>
                      <div className="flex items-center justify-between pt-1">
                        <span className="font-black text-sm tabular-nums" style={{ color: primaryColor }}>
                          {product.hasSizes && product.sizes?.length ? t.fromPrefix : ''}
                          {formatMoney(displayPrice, currency)}
                        </span>
                        <span
                          className="w-7 h-7 rounded-full flex items-center justify-center text-white shrink-0"
                          style={{ backgroundColor: primaryColor, color: primaryContrast }}
                        >
                          <Plus size={15} />
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Live Cashier Ticket / Comanda */}
        <div
          className={`lg:col-span-4 ${
            mobilePanel === 'menu' ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="lg:sticky lg:top-[76px] rounded-3xl bg-white border border-stone-200 shadow-sm overflow-hidden flex flex-col lg:max-h-[calc(100vh-92px)]">
            {/* Ticket Header */}
            <div className="px-4 py-3.5 border-b border-stone-200 flex items-center justify-between gap-2 bg-stone-50">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobilePanel('menu')}
                  className="lg:hidden px-2.5 py-1.5 rounded-xl bg-white border border-stone-300 text-stone-800 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 active:scale-95"
                >
                  <ArrowLeft size={14} />
                  <span>{t.backToMenuBtn}</span>
                </button>
                <ShoppingBag size={18} style={{ color: primaryColor }} className="shrink-0" />
                <h2 className="font-serif font-black text-base text-stone-900 truncate">
                  {t.currentOrder} ({cart.reduce((s, i) => s + i.quantity, 0)})
                </h2>
              </div>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCart([]);
                    setMobilePanel('menu');
                  }}
                  className="text-[11px] font-bold text-red-600 hover:text-red-700 cursor-pointer flex items-center gap-1 shrink-0"
                >
                  <Trash2 size={13} /> {t.clearBtn}
                </button>
              )}
            </div>

            {/* Last Order Success Banner */}
            {lastCreatedOrder && cart.length === 0 && (
              <div className="m-4 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 size={22} className="text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-black text-sm text-emerald-950">
                      {t.orderRegistered(lastCreatedOrder.orderNumber || '')}
                    </p>
                    <p className="text-xs text-emerald-800">
                      {lastCreatedOrder.customerName} · {formatMoney(lastCreatedOrder.total, currency)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isPrinting}
                    onClick={handlePrintLastOrder}
                    className="flex-1 py-2 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {isPrinting ? <Loader2 size={14} className="animate-spin" /> : <Printer size={14} />}
                    {t.printTicket}
                  </button>
                  <button
                    type="button"
                    onClick={() => setLastCreatedOrder(null)}
                    className="py-2 px-3 rounded-xl bg-white border border-emerald-300 text-emerald-900 text-xs font-bold cursor-pointer"
                  >
                    {t.close}
                  </button>
                </div>
              </div>
            )}

            {/* Scrollable Items + Checkout Form */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {cart.length === 0 ? (
                <div className="py-10 text-center text-stone-400 space-y-2">
                  <ShoppingBag size={36} className="mx-auto opacity-40" />
                  <p className="text-sm font-semibold">{t.emptyCartHint}</p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {cart.map((item) => {
                    const prod = products.find((p) => p.id === item.productId);
                    const localizedProd = prod ? getLocalizedProduct(prod, cashierLang) : null;
                    const unitPrice = getCartItemUnitPrice(item);
                    return (
                      <div
                        key={item.id}
                        className="p-3 rounded-2xl bg-stone-50 border border-stone-200 space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold text-sm text-stone-900 leading-tight">
                              {localizedProd?.title || prod?.title || 'Item'}
                            </p>
                            {item.selectedSize && (
                              <p className="text-[11px] font-semibold text-stone-600">
                                {t.sizeLabel}: {item.selectedSize.name}
                              </p>
                            )}
                            {item.sandwichOptions?.fillings?.length ? (
                              <p className="text-[11px] text-stone-600">
                                {t.fillingsLabel}: {item.sandwichOptions.fillings.join(', ')}
                              </p>
                            ) : null}
                            {item.mealOptions?.sides?.length ? (
                              <p className="text-[11px] text-stone-600">
                                {t.extrasLabel}: {item.mealOptions.sides.map((s) => getLocalizedSideName(s, cashierLang)).join(', ')}
                              </p>
                            ) : null}
                            {item.mealOptions?.removals?.length ? (
                              <p className="text-[11px] text-red-600">
                                {t.withoutLabel}: {item.mealOptions.removals.join(', ')}
                              </p>
                            ) : null}
                            {item.observation && (
                              <p className="text-[11px] italic text-stone-500">
                                {t.obsLabel}: {item.observation}
                              </p>
                            )}
                          </div>
                          <span className="font-black text-sm tabular-nums text-stone-900 shrink-0">
                            {formatMoney(unitPrice * item.quantity, currency)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[11px] text-stone-500">
                            {formatMoney(unitPrice, currency)} {t.eachLabel}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => updateCartQuantity(item.id, -1)}
                              className="w-7 h-7 rounded-lg bg-white border border-stone-300 flex items-center justify-center hover:bg-stone-100 cursor-pointer"
                            >
                              <Minus size={13} />
                            </button>
                            <span className="w-6 text-center text-xs font-black tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQuantity(item.id, 1)}
                              className="w-7 h-7 rounded-lg text-white flex items-center justify-center cursor-pointer"
                              style={{ backgroundColor: primaryColor, color: primaryContrast }}
                            >
                              <Plus size={13} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Customer, Modality & Payment Controls */}
              {cart.length > 0 && (
                <div className="space-y-3 pt-2 border-t border-stone-200">
                  {/* Dine-In / Takeout */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setOrderType('dine_in')}
                      className="py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                      style={
                        orderType === 'dine_in'
                          ? { backgroundColor: primaryColor, color: primaryContrast, borderColor: primaryColor }
                          : { backgroundColor: '#FFFFFF', color: '#44403C', borderColor: '#D6D3D1' }
                      }
                    >
                      <UtensilsCrossed size={14} /> {t.dineIn}
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrderType('takeout')}
                      className="py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                      style={
                        orderType === 'takeout'
                          ? { backgroundColor: primaryColor, color: primaryContrast, borderColor: primaryColor }
                          : { backgroundColor: '#FFFFFF', color: '#44403C', borderColor: '#D6D3D1' }
                      }
                    >
                      <ShoppingBag size={14} /> {t.takeout}
                    </button>
                  </div>

                  {/* Customer Name + Table */}
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder={t.customerPlaceholder}
                      className="col-span-2 px-3 py-2 rounded-xl border border-stone-300 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-stone-900/15"
                    />
                    <input
                      type="text"
                      value={tableOrPager}
                      onChange={(e) => setTableOrPager(e.target.value)}
                      placeholder={t.tablePlaceholder}
                      className="px-3 py-2 rounded-xl border border-stone-300 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-stone-900/15"
                    />
                  </div>

                  <input
                    type="text"
                    value={orderObservation}
                    onChange={(e) => setOrderObservation(e.target.value)}
                    placeholder={t.orderNotePlaceholder}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-stone-900/15"
                  />

                  {/* Payment Method */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-wider text-stone-500">
                      {t.paymentMethodLabel}
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'card', label: t.payCard, icon: CreditCard },
                          { id: 'cash', label: t.payCash, icon: Banknote },
                          { id: 'pix', label: 'PIX', icon: QrCode },
                          { id: 'venmo', label: 'Venmo', icon: Smartphone },
                          { id: 'paypal', label: 'PayPal', icon: Smartphone },
                          { id: 'cashapp', label: 'Cash App', icon: Smartphone },
                          { id: 'zelle', label: 'Zelle', icon: Smartphone },
                        ] as const
                      ).map(({ id, label, icon: Icon }) => {
                        const active = paymentMethod === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setPaymentMethod(id)}
                            className="py-2 px-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-all"
                            style={
                              active
                                ? { backgroundColor: '#1C1917', color: '#FFFFFF', borderColor: '#1C1917' }
                                : { backgroundColor: '#FAFAF9', color: '#44403C', borderColor: '#D6D3D1' }
                            }
                          >
                            <Icon size={12} /> {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Cash Change Calculator */}
                  {paymentMethod === 'cash' && (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-[11px] font-bold text-amber-950">{t.cashReceivedLabel}</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={cashReceivedInput}
                          onChange={(e) => setCashReceivedInput(e.target.value)}
                          placeholder={grandTotal.toFixed(2)}
                          className="w-28 px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-right text-sm font-black tabular-nums"
                        />
                      </div>
                      {cashReceivedNum > 0 && (
                        <div className="flex items-center justify-between text-xs font-black">
                          <span className="text-amber-900">{t.changeDueLabel}</span>
                          <span className={cashReceivedNum >= grandTotal ? 'text-emerald-700' : 'text-red-600'}>
                            {cashReceivedNum >= grandTotal
                              ? formatMoney(changeDue, currency)
                              : `${t.missingPrefix} ${formatMoney(grandTotal - cashReceivedNum, currency)}`}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Mark as Paid toggle */}
                  <label className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 cursor-pointer">
                    <span className="text-xs font-bold text-emerald-950">{t.markAsPaidLabel}</span>
                    <input
                      type="checkbox"
                      checked={markAsPaid}
                      onChange={(e) => setMarkAsPaid(e.target.checked)}
                      className="w-4 h-4 accent-emerald-700 cursor-pointer"
                    />
                  </label>
                </div>
              )}
            </div>

            {/* Ticket Footer Totals + Finalize CTA */}
            <div className="p-4 border-t border-stone-200 bg-stone-50 space-y-3">
              <div className="space-y-1 text-xs">
                <div className="flex justify-between text-stone-600">
                  <span>{t.subtotal}</span>
                  <span className="font-bold tabular-nums">{formatMoney(subtotal, currency)}</span>
                </div>
                {taxRate > 0 && (
                  <div className="flex justify-between text-stone-600">
                    <span>
                      {t.taxLabel} ({taxRate}%)
                    </span>
                    <span className="font-bold tabular-nums">{formatMoney(taxAmount, currency)}</span>
                  </div>
                )}
                <div className="flex justify-between text-lg font-serif font-black text-stone-900 pt-1 border-t border-stone-200">
                  <span>{t.total}</span>
                  <span className="tabular-nums" style={{ color: primaryColor }}>
                    {formatMoney(grandTotal, currency)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setMobilePanel('menu')}
                className="lg:hidden w-full py-2.5 rounded-2xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.99]"
              >
                <ArrowLeft size={15} />
                <span>{t.addMoreItemsBtn}</span>
              </button>

              <button
                type="button"
                disabled={cart.length === 0 || isSubmitting}
                onClick={handleFinalizeOrder}
                className="w-full py-3.5 rounded-2xl font-black text-sm shadow-lg flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed hover:brightness-110 active:scale-[0.99]"
                style={{ backgroundColor: primaryColor, color: primaryContrast }}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 size={18} className="animate-spin" /> {t.submittingOrder}
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={18} />
                    {markAsPaid ? t.finalizeAndSend : t.registerAwaiting}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Floating Cart Bar on Vertical / Tablet Cashier Screens (< lg) — Never auto-opens checkout when adding items */}
      {mobilePanel === 'menu' && (cart.length > 0 || lastCreatedOrder) && (
        <div className="lg:hidden fixed bottom-4 left-4 right-4 z-40">
          <button
            type="button"
            onClick={() => setMobilePanel('cart')}
            className="w-full min-h-[58px] px-5 rounded-2xl shadow-2xl flex items-center justify-between gap-3 font-bold transition-transform active:scale-[0.98] cursor-pointer"
            style={{ backgroundColor: primaryColor, color: primaryContrast }}
          >
            <div className="flex items-center gap-2.5 font-serif text-base">
              <ShoppingBag size={20} />
              <span>{t.viewCartBtn}</span>
            </div>
            <div className="flex items-center gap-2 text-xs font-black">
              <span className="px-2.5 py-1 rounded-full bg-white/20 tabular-nums">
                {cart.reduce((s, i) => s + i.quantity, 0)}
              </span>
              <span className="text-base tabular-nums">{formatMoney(grandTotal, currency)}</span>
            </div>
          </button>
        </div>
      )}

      {/* Fast Item Customization Modal for Cashier */}
      <AnimatePresence>
        {customizingProduct && (() => {
          const localizedCustom = getLocalizedProduct(customizingProduct, cashierLang);
          const fillingsList = (customizingProduct.customFillings || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
          const maxFillings = getMaxFillingsForSize(customizingProduct, modalSize);
          const allowedSidesList = sides.filter((s) =>
            customizingProduct.allowedSides?.includes(s.id)
          );
          const ingredientsList = (customizingProduct.ingredients || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);

          const basePrice = modalSize
            ? modalSize.price
            : customizingProduct.price || customizingProduct.oldPrice || 0;
          const sidesSum = modalSides.reduce((acc, s) => acc + (s.price || 0), 0);
          const itemTotal = (basePrice + sidesSum) * modalQty;

          return (
            <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setCustomizingProduct(null)}
                className="absolute inset-0 bg-black/55 backdrop-blur-xs"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 12 }}
                className="relative w-full max-w-lg max-h-[90vh] bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col"
              >
                <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between">
                  <div>
                    <h3 className="font-serif font-black text-lg text-stone-900">
                      {localizedCustom.title}
                    </h3>
                    <p className="text-xs text-stone-500">{t.selectOptionsHint}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCustomizingProduct(null)}
                    className="w-9 h-9 rounded-full bg-stone-100 hover:bg-stone-200 flex items-center justify-center cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="p-5 overflow-y-auto space-y-5">
                  {/* Sizes */}
                  {customizingProduct.hasSizes && customizingProduct.sizes && customizingProduct.sizes.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-black uppercase tracking-wider text-stone-700">
                        {t.sizeVariationTitle}
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        {customizingProduct.sizes.map((sz) => {
                          const selected = modalSize?.id === sz.id;
                          return (
                            <button
                              key={sz.id}
                              type="button"
                              onClick={() => {
                                setModalSize(sz);
                                const nextMax = getMaxFillingsForSize(customizingProduct, sz);
                                setModalFillings((prev) => prev.slice(0, nextMax));
                              }}
                              className="p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between"
                              style={
                                selected
                                  ? { backgroundColor: primaryColor, color: primaryContrast, borderColor: primaryColor }
                                  : { backgroundColor: '#FAFAF9', color: '#1C1917', borderColor: '#D6D3D1' }
                              }
                            >
                              <span className="text-xs font-bold">{sz.name}</span>
                              <span className="text-xs font-black tabular-nums">
                                {formatMoney(sz.price, currency)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Fillings FIRST */}
                  {customizingProduct.isCustomSandwich && fillingsList.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-black uppercase tracking-wider text-stone-700">
                          {t.fillingsTitle} {customizingProduct.fillingsRequired !== false ? '*' : ''}
                        </p>
                        <span className="text-[11px] font-bold text-stone-500">
                          {modalFillings.length} / {maxFillings}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {fillingsList.map((filling) => {
                          const selected = modalFillings.includes(filling);
                          return (
                            <button
                              key={filling}
                              type="button"
                              onClick={() => {
                                setModalFillings((prev) => {
                                  if (prev.includes(filling)) {
                                    return prev.filter((f) => f !== filling);
                                  }
                                  if (maxFillings === 1) return [filling];
                                  if (prev.length >= maxFillings) {
                                    toast.info(t.toastMaxFillings(maxFillings));
                                    return prev;
                                  }
                                  return [...prev, filling];
                                });
                              }}
                              className="p-2.5 rounded-xl border text-left text-xs font-bold transition-all cursor-pointer"
                              style={
                                selected
                                  ? { backgroundColor: primaryColor, color: primaryContrast, borderColor: primaryColor }
                                  : { backgroundColor: '#FFFFFF', color: '#1C1917', borderColor: '#D6D3D1' }
                              }
                            >
                              {filling}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Sides / Extras */}
                  {customizingProduct.isMeal && allowedSidesList.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-black uppercase tracking-wider text-stone-700">
                        {t.sidesExtrasTitle}
                      </p>
                      <div className="space-y-1.5">
                        {allowedSidesList.map((side) => {
                          const qty = modalSides.filter((s) => s.id === side.id).length;
                          return (
                            <div
                              key={side.id}
                              className="p-2.5 rounded-xl border border-stone-200 flex items-center justify-between"
                            >
                              <div>
                                <p className="text-xs font-bold text-stone-900">
                                  {getLocalizedSideName(side, cashierLang)}
                                </p>
                                <p className="text-[11px] text-stone-500">
                                  {side.price > 0 ? `+ ${formatMoney(side.price, currency)}` : t.freeLabel}
                                </p>
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const idx = modalSides.findIndex((s) => s.id === side.id);
                                    if (idx >= 0) {
                                      setModalSides((prev) => prev.filter((_, i) => i !== idx));
                                    }
                                  }}
                                  className="w-7 h-7 rounded-full border border-stone-300 flex items-center justify-center cursor-pointer"
                                >
                                  <Minus size={13} />
                                </button>
                                <span className="w-5 text-center text-xs font-black">{qty}</span>
                                <button
                                  type="button"
                                  onClick={() => setModalSides((prev) => [...prev, side])}
                                  className="w-7 h-7 rounded-full text-white flex items-center justify-center cursor-pointer"
                                  style={{ backgroundColor: primaryColor, color: primaryContrast }}
                                >
                                  <Plus size={13} />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Ingredient Removals */}
                  {customizingProduct.isMeal && ingredientsList.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-black uppercase tracking-wider text-stone-700">
                        {t.removeIngredientsTitle}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {ingredientsList.map((ing) => {
                          const removed = modalRemovals.includes(ing);
                          return (
                            <button
                              key={ing}
                              type="button"
                              onClick={() =>
                                setModalRemovals((prev) =>
                                  prev.includes(ing) ? prev.filter((x) => x !== ing) : [...prev, ing]
                                )
                              }
                              className="px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer transition-all"
                              style={
                                removed
                                  ? { backgroundColor: '#DC2626', color: '#FFFFFF', borderColor: '#DC2626' }
                                  : { backgroundColor: '#FAFAF9', color: '#44403C', borderColor: '#D6D3D1' }
                              }
                            >
                              {removed ? `${t.removePrefix} ${ing}` : ing}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Item Observation */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-black uppercase tracking-wider text-stone-700">
                      {t.itemNoteTitle}
                    </label>
                    <input
                      type="text"
                      value={modalObs}
                      onChange={(e) => setModalObs(e.target.value)}
                      placeholder={t.itemNotePlaceholder}
                      className="w-full px-3 py-2.5 rounded-xl border border-stone-300 text-xs"
                    />
                  </div>
                </div>

                <div className="p-4 border-t border-stone-200 bg-stone-50 flex items-center gap-3">
                  <div className="flex items-center gap-2 bg-white border border-stone-300 rounded-xl px-2 py-1.5">
                    <button
                      type="button"
                      onClick={() => setModalQty((q) => Math.max(1, q - 1))}
                      className="w-7 h-7 rounded-lg hover:bg-stone-100 flex items-center justify-center cursor-pointer"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="w-6 text-center text-sm font-black">{modalQty}</span>
                    <button
                      type="button"
                      onClick={() => setModalQty((q) => q + 1)}
                      className="w-7 h-7 rounded-lg hover:bg-stone-100 flex items-center justify-center cursor-pointer"
                    >
                      <Plus size={14} />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleConfirmCustomizedItem}
                    className="flex-1 py-3 rounded-xl font-black text-sm shadow-md cursor-pointer hover:brightness-110"
                    style={{ backgroundColor: primaryColor, color: primaryContrast }}
                  >
                    {t.addCta} · {formatMoney(itemTotal, currency)}
                  </button>
                </div>
              </motion.div>
            </div>
          );
        })()}
      </AnimatePresence>
    </div>
  );
};
