import React, { useMemo, useState } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import {
  DisplayOrientation,
  DisplayProfile,
  DisplayScreenTarget,
  DisplaySizePreset,
  Settings,
} from '../types';
import {
  buildDisplayProfileUrl,
  DISPLAY_SIZE_PRESETS,
  getPresetMeta,
  getTargetDisplayLabel,
} from '../utils/displayProfiles';
import { QRCodeSVG } from 'qrcode.react';
import { toast } from 'sonner';
import {
  Check,
  ChefHat,
  Copy,
  Download,
  ExternalLink,
  Lock,
  Monitor,
  Pencil,
  Plus,
  QrCode,
  ShieldCheck,
  Smartphone,
  Store,
  Tablet,
  Trash2,
  Tv,
} from 'lucide-react';

interface AdminScreensAndQrTabProps {
  settings: Settings;
  setSettings: React.Dispatch<React.SetStateAction<Settings>>;
  onOpenKDS?: () => void;
  onOpenCashier?: () => void;
}

function downloadSvgAsPng(svgElementId: string, filename: string) {
  const svgEl = document.getElementById(svgElementId);
  if (!svgEl) {
    toast.error('QR Code não encontrado para download.');
    return;
  }
  const serializer = new XMLSerializer();
  const svgStr = serializer.serializeToString(svgEl);
  const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  const img = new Image();
  img.onload = () => {
    const size = 600;
    const pad = 48;
    const canvas = document.createElement('canvas');
    canvas.width = size + pad * 2;
    canvas.height = size + pad * 2;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, pad, pad, size, size);
    URL.revokeObjectURL(url);

    const pngUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    toast.success(`QR Code salvo (${filename})`);
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    toast.error('Erro ao gerar imagem PNG do QR Code.');
  };
  img.src = url;
}

export const AdminScreensAndQrTab: React.FC<AdminScreensAndQrTabProps> = ({
  settings,
  setSettings,
  onOpenKDS,
  onOpenCashier,
}) => {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const primaryColor = settings?.primaryColor || '#865d39';

  const profiles: DisplayProfile[] = useMemo(
    () => (Array.isArray(settings.displayProfiles) ? settings.displayProfiles : []),
    [settings.displayProfiles]
  );

  // Add / Edit Profile Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formTarget, setFormTarget] = useState<DisplayScreenTarget>('totem');
  const [formPreset, setFormPreset] = useState<DisplaySizePreset>('monitor_21');
  const [formOrientation, setFormOrientation] = useState<DisplayOrientation>('portrait');
  const [formScale, setFormScale] = useState<number>(108);
  const [formColumns, setFormColumns] = useState<number>(3);
  const [savingProfiles, setSavingProfiles] = useState(false);

  // Fullscreen Security Local State
  const [exitPasswordDraft, setExitPasswordDraft] = useState(settings.totemExitPassword || '');
  const [kioskTargetUrl, setKioskTargetUrl] = useState<string>('default_totem');
  const [copiedCmd, setCopiedCmd] = useState<'chrome' | 'edge' | null>(null);

  const persistPartialSettings = async (patch: Partial<Settings>, successMsg?: string) => {
    setSavingProfiles(true);
    try {
      setSettings((prev) => ({ ...prev, ...patch }));
      await setDoc(doc(db, 'configuracoes', 'geral'), patch, { merge: true });
      if (successMsg) toast.success(successMsg);
    } catch (err) {
      console.error('Erro ao salvar configurações de telas:', err);
      toast.error('Erro ao salvar no banco de dados. Tente novamente.');
    } finally {
      setSavingProfiles(false);
    }
  };

  const applyPresetDefaults = (
    target: DisplayScreenTarget,
    preset: DisplaySizePreset,
    orientation: DisplayOrientation
  ) => {
    const meta = getPresetMeta(preset);
    setFormScale(meta.defaultScale[target][orientation]);
    setFormColumns(meta.defaultColumns[target][orientation]);
  };

  const resetForm = () => {
    setEditingId(null);
    setFormName('');
    setFormTarget('totem');
    setFormPreset('monitor_21');
    setFormOrientation('portrait');
    applyPresetDefaults('totem', 'monitor_21', 'portrait');
  };

  const handleEditProfile = (profile: DisplayProfile) => {
    setEditingId(profile.id);
    setFormName(profile.name);
    setFormTarget(profile.target);
    setFormPreset(profile.sizePreset);
    setFormOrientation(profile.orientation);
    setFormScale(profile.scalePercent);
    setFormColumns(profile.columns || 3);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = formName.trim();
    if (!cleanName) {
      toast.error('Digite um nome para identificar este monitor (ex: Totem Entrada 32").');
      return;
    }

    const slugBase = cleanName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 24);

    const safeScale = Math.min(160, Math.max(65, Math.round(Number(formScale) || 100)));
    const safeCols = Math.min(4, Math.max(1, Math.round(Number(formColumns) || 3)));

    let updated: DisplayProfile[];
    if (editingId) {
      updated = profiles.map((p) =>
        p.id === editingId
          ? {
              ...p,
              name: cleanName,
              target: formTarget,
              sizePreset: formPreset,
              orientation: formOrientation,
              scalePercent: safeScale,
              columns: safeCols,
            }
          : p
      );
    } else {
      const uniqueId = `${formTarget}-${slugBase || 'tela'}-${Math.random().toString(36).slice(2, 6)}`;
      const newProfile: DisplayProfile = {
        id: uniqueId,
        name: cleanName,
        target: formTarget,
        sizePreset: formPreset,
        orientation: formOrientation,
        scalePercent: safeScale,
        columns: safeCols,
      };
      updated = [...profiles, newProfile];
    }

    await persistPartialSettings(
      { displayProfiles: updated },
      editingId ? 'Perfil de monitor atualizado e salvo!' : 'Novo monitor cadastrado com link e QR Code!'
    );
    resetForm();
  };

  const handleDeleteProfile = async (id: string) => {
    const updated = profiles.filter((p) => p.id !== id);
    await persistPartialSettings({ displayProfiles: updated }, 'Monitor removido.');
    if (editingId === id) resetForm();
  };

  const coreScreens = [
    {
      id: 'totem',
      title: 'Totem (Autoatendimento)',
      subtitle: 'Tela principal na loja para o cliente montar e pagar o pedido',
      url: `${origin}/`,
      badge: 'CLIENTE · LOJA',
      accentBg: primaryColor,
      icon: Monitor,
      onOpen: () => {
        window.history.pushState({}, '', '/');
        window.location.reload();
      },
    },
    {
      id: 'mobile',
      title: 'App Mobile (Retirada)',
      subtitle: 'Link/QR para clientes pedirem do celular (mesa, Instagram ou balcão)',
      url: `${origin}/order`,
      badge: 'CLIENTE · CELULAR',
      accentBg: '#0284c7',
      icon: Smartphone,
      onOpen: () => {
        window.history.pushState({}, '', '/order');
        window.location.reload();
      },
    },
    {
      id: 'cashier',
      title: 'Caixa / PDV (Balcão)',
      subtitle: 'Tela exclusiva do caixa para lançar pedidos rápidos sem ver o Admin',
      url: `${origin}/cashier`,
      badge: 'FUNCIONÁRIO · CAIXA',
      accentBg: '#047857',
      icon: Store,
      onOpen: () => {
        if (onOpenCashier) onOpenCashier();
        else {
          window.history.pushState({}, '', '/cashier');
          window.location.reload();
        }
      },
    },
    {
      id: 'kds',
      title: 'Cozinha / KDS (TV)',
      subtitle: 'Fila ao vivo de preparo e conferência de pagamento para a cozinha',
      url: `${origin}/kds`,
      badge: 'FUNCIONÁRIO · COZINHA',
      accentBg: '#1c1917',
      icon: ChefHat,
      onOpen: () => {
        if (onOpenKDS) onOpenKDS();
        else {
          window.history.pushState({}, '', '/kds');
          window.location.reload();
        }
      },
    },
  ];

  const resolvedKioskUrlForGuide = useMemo(() => {
    if (kioskTargetUrl === 'default_totem') return `${origin}/`;
    const found = profiles.find((p) => p.id === kioskTargetUrl);
    return found ? buildDisplayProfileUrl(origin, found) : `${origin}/`;
  }, [kioskTargetUrl, origin, profiles]);

  const chromeKioskCmd = `"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" --kiosk --disable-pinch --overscroll-history-navigation=0 "${resolvedKioskUrlForGuide}"`;
  const edgeKioskCmd = `"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe" --kiosk "${resolvedKioskUrlForGuide}" --edge-kiosk-type=fullscreen --no-first-run`;

  return (
    <div className="max-w-6xl space-y-8 pb-12">
      {/* Header */}
      <div className="border-b border-gray-200/60 pb-5">
        <h1 className="text-3xl font-serif font-black" style={{ color: primaryColor }}>
          Telas, Monitores & QR Codes
        </h1>
        <p className="text-sm text-black font-semibold opacity-70 mt-1">
          Acesse e baixe todos os 4 links/QR Codes do sistema, cadastre múltiplos monitores de tamanhos diferentes e ative a trava de segurança da tela cheia.
        </p>
      </div>

      {/* SECTION 1: ALL 4 SYSTEM LINKS & QR CODES */}
      <section className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-xl font-serif font-black text-stone-900 flex items-center gap-2">
              <QrCode size={22} style={{ color: primaryColor }} />
              Central de Acessos & QR Codes (4 Telas Principais)
            </h2>
            <p className="text-xs text-stone-600 font-medium">
              Envie para os funcionários apenas o link/QR da Cozinha ou do Caixa — o Painel Admin permanece restrito ao dono.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {coreScreens.map((scr) => {
            const Icon = scr.icon;
            const svgId = `core-qr-svg-${scr.id}`;
            return (
              <div
                key={scr.id}
                className="rounded-3xl bg-white/90 border border-stone-200 shadow-sm p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-xs"
                      style={{ backgroundColor: scr.accentBg }}
                    >
                      <Icon size={20} />
                    </div>
                    <span className="text-[9px] font-black uppercase tracking-wider px-2 py-1 rounded-full bg-stone-100 text-stone-700 border border-stone-200">
                      {scr.badge}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-serif font-black text-base text-stone-900 leading-snug">
                      {scr.title}
                    </h3>
                    <p className="text-[11px] text-stone-500 font-medium mt-0.5 leading-relaxed">
                      {scr.subtitle}
                    </p>
                  </div>

                  {/* QR Code */}
                  <div className="p-3.5 bg-white rounded-2xl border border-stone-200 shadow-inner flex items-center justify-center">
                    <QRCodeSVG
                      id={svgId}
                      value={scr.url}
                      size={148}
                      level="M"
                      bgColor="#FFFFFF"
                      fgColor="#111111"
                    />
                  </div>

                  <div className="px-2.5 py-1.5 rounded-xl bg-stone-100 border border-stone-200 text-[10px] font-mono text-stone-700 truncate">
                    {scr.url}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(scr.url);
                        toast.success(`Link "${scr.title}" copiado!`);
                      }}
                      className="py-2 px-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Copy size={13} /> Copiar
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadSvgAsPng(svgId, `qrcode-${scr.id}.png`)}
                      className="py-2 px-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-900 border border-stone-300 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Download size={13} /> Baixar QR
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={scr.onOpen}
                    className="w-full py-2 px-3 rounded-xl text-white text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:brightness-110 transition-all"
                    style={{ backgroundColor: scr.accentBg }}
                  >
                    <ExternalLink size={13} /> Abrir esta Tela
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 2: MULTI-MONITOR PROFILES (TOTEM, CASHIER, KITCHEN) */}
      <section className="rounded-3xl bg-white/90 border border-stone-200 shadow-sm p-6 space-y-6">
        <div className="border-b border-stone-200 pb-4">
          <span className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-800">
            Adaptação Automática por Aparelho
          </span>
          <h2 className="text-xl font-serif font-black text-stone-900 flex items-center gap-2 mt-0.5">
            <Tv size={22} style={{ color: primaryColor }} />
            Cadastrar Monitores & Tamanhos de Tela (iPad até TV 55&quot;)
          </h2>
          <p className="text-xs text-stone-600 font-medium mt-1">
            Cadastre quantos monitores quiser para Totem, Balcão/Caixa ou Cozinha — inclusive 2 ou mais Totens de tamanhos diferentes. Cada monitor ganha um <strong>link e QR Code próprio</strong> que já abre na escala e colunas ideais automaticamente!
          </p>
        </div>

        {/* Form to add/edit display profile */}
        <form onSubmit={handleSaveProfile} className="p-5 rounded-2xl bg-stone-50 border border-stone-200 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black uppercase tracking-wider text-stone-800 flex items-center gap-1.5">
              {editingId ? <Pencil size={15} /> : <Plus size={16} />}
              {editingId ? 'Editando Monitor Cadastrado' : 'Adicionar Novo Monitor / Dispositivo'}
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-bold text-stone-500 hover:text-stone-900 underline cursor-pointer"
              >
                Cancelar edição
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Nome */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600">
                Nome do Monitor *
              </label>
              <input
                type="text"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder='Ex: Totem 1 (32" Vertical) ou iPad Balcão'
                className="w-full p-2.5 rounded-xl border border-stone-300 bg-white text-sm font-semibold"
              />
            </div>

            {/* Tipo de Tela */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600">
                Tipo de Tela
              </label>
              <div className="grid grid-cols-3 gap-1.5 bg-white p-1 rounded-xl border border-stone-300">
                {(
                  [
                    { id: 'totem', label: 'Totem' },
                    { id: 'cashier', label: 'Caixa' },
                    { id: 'kds', label: 'Cozinha' },
                  ] as const
                ).map((opt) => {
                  const active = formTarget === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setFormTarget(opt.id);
                        applyPresetDefaults(opt.id, formPreset, formOrientation);
                      }}
                      className="py-2 rounded-lg text-xs font-black transition-all cursor-pointer"
                      style={
                        active
                          ? { backgroundColor: primaryColor, color: '#ffffff' }
                          : { color: '#44403C' }
                      }
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Formato / Orientação */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600">
                Formato da Tela
              </label>
              <div className="grid grid-cols-2 gap-1.5 bg-white p-1 rounded-xl border border-stone-300">
                {(
                  [
                    { id: 'portrait', label: 'Vertical (Em pé)' },
                    { id: 'landscape', label: 'Horizontal (Deitado)' },
                  ] as const
                ).map((opt) => {
                  const active = formOrientation === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setFormOrientation(opt.id);
                        applyPresetDefaults(formTarget, formPreset, opt.id);
                      }}
                      className="py-2 rounded-lg text-xs font-black transition-all cursor-pointer"
                      style={
                        active
                          ? { backgroundColor: '#1C1917', color: '#ffffff' }
                          : { color: '#44403C' }
                      }
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tamanho do Monitor */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600">
                Tamanho do Monitor
              </label>
              <select
                value={formPreset}
                onChange={(e) => {
                  const next = e.target.value as DisplaySizePreset;
                  setFormPreset(next);
                  applyPresetDefaults(formTarget, next, formOrientation);
                }}
                className="w-full p-2.5 rounded-xl border border-stone-300 bg-white text-sm font-bold text-stone-900"
              >
                {DISPLAY_SIZE_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} ({p.dimensionsHint})
                  </option>
                ))}
              </select>
            </div>

            {/* Escala / Zoom */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600 flex items-center justify-between">
                <span>Escala / Zoom Automático</span>
                <span className="font-black text-stone-900">{formScale}%</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={70}
                  max={145}
                  step={2}
                  value={formScale}
                  onChange={(e) => setFormScale(parseInt(e.target.value, 10))}
                  className="flex-1 accent-stone-900 cursor-pointer"
                />
                <input
                  type="number"
                  min={65}
                  max={160}
                  value={formScale}
                  onChange={(e) => setFormScale(parseInt(e.target.value, 10) || 100)}
                  className="w-16 p-1.5 rounded-lg border border-stone-300 bg-white text-xs font-black text-center"
                />
              </div>
            </div>

            {/* Colunas por Linha */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-stone-600">
                Colunas de Itens / Pedidos
              </label>
              <div className="grid grid-cols-4 gap-1.5 bg-white p-1 rounded-xl border border-stone-300">
                {[1, 2, 3, 4].map((col) => {
                  const disabled = formTarget !== 'kds' && col === 1;
                  const active = formColumns === col;
                  return (
                    <button
                      key={col}
                      type="button"
                      disabled={disabled}
                      onClick={() => setFormColumns(col)}
                      className="py-2 rounded-lg text-xs font-black transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                      style={
                        active
                          ? { backgroundColor: primaryColor, color: '#ffffff' }
                          : { color: '#44403C' }
                      }
                    >
                      {col}x
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={savingProfiles}
              className="px-6 py-2.5 rounded-xl text-white text-xs font-black uppercase tracking-wider shadow-md flex items-center gap-2 cursor-pointer hover:brightness-110 disabled:opacity-60"
              style={{ backgroundColor: primaryColor }}
            >
              <Plus size={15} />
              {editingId ? 'Salvar Alterações do Monitor' : 'Cadastrar Monitor & Gerar QR Code'}
            </button>
          </div>
        </form>

        {/* Registered Display Profiles List */}
        {profiles.length === 0 ? (
          <div className="p-8 rounded-2xl border border-dashed border-stone-300 bg-stone-50/60 text-center space-y-2">
            <Tablet size={28} className="mx-auto text-stone-400" />
            <p className="text-sm font-bold text-stone-700">Nenhum monitor personalizado cadastrado ainda</p>
            <p className="text-xs text-stone-500 max-w-md mx-auto">
              Use o formulário acima para cadastrar seus monitores (ex: &quot;Totem Entrada 32&quot;&quot;, &quot;Totem iPad 11&quot;&quot;, &quot;TV Cozinha 43&quot;&quot;). Cada um terá seu próprio link e QR Code!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {profiles.map((profile) => {
              const url = buildDisplayProfileUrl(origin, profile);
              const presetMeta = getPresetMeta(profile.sizePreset);
              const svgId = `profile-qr-svg-${profile.id}`;
              return (
                <div
                  key={profile.id}
                  className="p-4 rounded-2xl bg-white border border-stone-200 shadow-2xs flex flex-col justify-between gap-3"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="inline-block text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-100 text-amber-900">
                          {getTargetDisplayLabel(profile.target)}
                        </span>
                        <h4 className="font-serif font-black text-base text-stone-900 mt-1 truncate">
                          {profile.name}
                        </h4>
                        <p className="text-[11px] text-stone-500 font-semibold">
                          {presetMeta.label} · {profile.orientation === 'portrait' ? 'Vertical' : 'Horizontal'} · {profile.scalePercent}% · {profile.columns || 3} col.
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleEditProfile(profile)}
                          className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 cursor-pointer"
                          title="Editar"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProfile(profile.id)}
                          className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer"
                          title="Excluir"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 flex items-center justify-center">
                      <QRCodeSVG
                        id={svgId}
                        value={url}
                        size={128}
                        level="M"
                        bgColor="#FFFFFF"
                        fgColor="#111111"
                      />
                    </div>

                    <div className="px-2.5 py-1.5 rounded-lg bg-stone-100 text-[10px] font-mono text-stone-700 truncate">
                      {url}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(url);
                        toast.success(`Link de "${profile.name}" copiado!`);
                      }}
                      className="py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Copy size={12} /> Link
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadSvgAsPng(svgId, `qrcode-${profile.id}.png`)}
                      className="py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-900 border border-stone-300 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Download size={12} /> QR
                    </button>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-2 rounded-xl text-white text-[11px] font-bold flex items-center justify-center gap-1 hover:brightness-110"
                      style={{ backgroundColor: primaryColor }}
                    >
                      <ExternalLink size={12} /> Abrir
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION 3: FULLSCREEN EXIT PASSWORD LOCK + WINDOWS KIOSK MODE GUIDE */}
      <section className="rounded-3xl bg-white/90 border border-stone-200 shadow-sm p-6 space-y-5">
        <div className="border-b border-stone-200 pb-4">
          <span className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-800">
            Segurança do Totem na Loja
          </span>
          <h2 className="text-xl font-serif font-black text-stone-900 flex items-center gap-2 mt-0.5">
            <ShieldCheck size={22} className="text-emerald-700" />
            Trava de Senha na Tela Cheia &amp; Modo Kiosk Blindado (Windows)
          </h2>
          <p className="text-xs text-stone-600 font-medium mt-1">
            Impede que clientes mexam no sistema ao apertar ESC e inclui o comando pronto para travar completamente o navegador no Windows (sem barra de tarefas ou ESC).
          </p>
        </div>

        {/* Toggle + Password */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <p className="text-sm font-black text-emerald-950 flex items-center gap-1.5">
                <Lock size={15} /> Exigir senha do Admin ao sair da Tela Cheia (Totem, Caixa e Cozinha)
              </p>
              <p className="text-xs text-emerald-900/80 mt-0.5">
                Quando ativado, se alguém tentar sair da Tela Cheia (ou apertar ESC) no Totem, no Caixa ou na Cozinha, a tela trava imediatamente pedindo a senha do Admin. Se errar ou cancelar, volta para a tela cheia.
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.totemFullscreenPasswordLock !== false}
              onChange={(e) =>
                persistPartialSettings(
                  { totemFullscreenPasswordLock: e.target.checked },
                  e.target.checked
                    ? 'Trava de senha da Tela Cheia ativada no Totem, Caixa e Cozinha!'
                    : 'Trava de senha da Tela Cheia desativada.'
                )
              }
              className="w-5 h-5 accent-emerald-700 cursor-pointer shrink-0"
            />
          </label>

          <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">
            <label className="text-xs font-black uppercase tracking-wider text-stone-700">
              Senha para sair da Tela Cheia (opcional)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="password"
                value={exitPasswordDraft}
                onChange={(e) => setExitPasswordDraft(e.target.value)}
                placeholder="Deixe vazio para usar a senha do Admin"
                className="flex-1 p-2.5 rounded-xl border border-stone-300 bg-white text-sm"
              />
              <button
                type="button"
                disabled={savingProfiles}
                onClick={() =>
                  persistPartialSettings(
                    { totemExitPassword: exitPasswordDraft.trim() },
                    'Senha de saída da Tela Cheia salva!'
                  )
                }
                className="px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold cursor-pointer"
              >
                Salvar
              </button>
            </div>
            <p className="text-[11px] text-stone-500">
              Se ficar vazio, o Totem aceitará a mesma senha configurada para o Painel Admin.
            </p>
          </div>
        </div>

        {/* Windows Native Kiosk Mode Copy-Paste Guide */}
        <div className="p-5 rounded-2xl bg-stone-900 text-stone-100 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-serif font-bold text-base text-white!">
                Blindagem Total no Windows (Desativa ESC, Alt+Tab e Barra de Tarefas)
              </h3>
              <p className="text-xs text-stone-300 mt-0.5">
                Para impedir 100% o acesso ao Windows atrás do navegador, crie um atalho na Área de Trabalho do computador do Totem com um dos comandos abaixo:
              </p>
            </div>

            {profiles.filter((p) => p.target === 'totem').length > 0 && (
              <select
                value={kioskTargetUrl}
                onChange={(e) => setKioskTargetUrl(e.target.value)}
                className="px-3 py-2 rounded-xl bg-white text-stone-900 text-xs font-bold shrink-0"
              >
                <option value="default_totem">Link padrão do Totem (/)</option>
                {profiles
                  .filter((p) => p.target === 'totem')
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      Perfil: {p.name}
                    </option>
                  ))}
              </select>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* Chrome Kiosk Command */}
            <div className="p-3.5 rounded-xl bg-white/8 border border-white/15 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-amber-300 uppercase tracking-wider">
                  Google Chrome — Modo Kiosk
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(chromeKioskCmd);
                    setCopiedCmd('chrome');
                    toast.success('Comando Chrome Kiosk copiado!');
                    setTimeout(() => setCopiedCmd(null), 2000);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white text-stone-900 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  {copiedCmd === 'chrome' ? <Check size={12} /> : <Copy size={12} />}
                  {copiedCmd === 'chrome' ? 'Copiado!' : 'Copiar'}
                </button>
              </div>
              <pre className="text-[11px] font-mono text-stone-200 whitespace-pre-wrap break-all bg-black/40 p-2.5 rounded-lg">
                {chromeKioskCmd}
              </pre>
            </div>

            {/* Edge Kiosk Command */}
            <div className="p-3.5 rounded-xl bg-white/8 border border-white/15 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-sky-300 uppercase tracking-wider">
                  Microsoft Edge — Modo Kiosk
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(edgeKioskCmd);
                    setCopiedCmd('edge');
                    toast.success('Comando Edge Kiosk copiado!');
                    setTimeout(() => setCopiedCmd(null), 2000);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white text-stone-900 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  {copiedCmd === 'edge' ? <Check size={12} /> : <Copy size={12} />}
                  {copiedCmd === 'edge' ? 'Copiado!' : 'Copiar'}
                </button>
              </div>
              <pre className="text-[11px] font-mono text-stone-200 whitespace-pre-wrap break-all bg-black/40 p-2.5 rounded-lg">
                {edgeKioskCmd}
              </pre>
            </div>
          </div>

          <ol className="text-xs text-stone-300 space-y-1 list-decimal list-inside pt-1">
            <li>Clique com o botão direito na Área de Trabalho do Windows → <strong>Novo → Atalho</strong>.</li>
            <li>Cole o comando copiado acima, clique em <strong>Avançar</strong> e dê o nome <strong>Easy Kioski Totem</strong>.</li>
            <li>Ao abrir esse atalho, o Totem abrirá blindado sem barra de endereços e sem sair com ESC (apenas a equipe sai com <strong>Alt + F4</strong>).</li>
          </ol>
        </div>
      </section>
    </div>
  );
};
