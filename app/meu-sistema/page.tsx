"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, Cpu, Globe2, Monitor, RefreshCw, ShieldAlert, Wifi } from "lucide-react";
import { ToolPage } from "@/components/tool-page";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  NOT_AVAILABLE,
  buildSystemReport,
  detectBrowser,
  detectOS,
  fetchPublicNetwork,
  formatBytesApprox,
  formatRegion,
  type PublicNetworkInfo,
  type SystemField,
  type SystemSection,
} from "@/lib/system-info";

type NetworkState =
  | { status: "loading" }
  | { status: "success"; data: PublicNetworkInfo }
  | { status: "error"; message: string };

interface UserAgentDataLike {
  architecture?: string;
  bitness?: string;
  mobile?: boolean;
  model?: string;
  platform?: string;
  getHighEntropyValues?: (hints: string[]) => Promise<UserAgentDataLike>;
}

type NavigatorExtended = Navigator & {
  deviceMemory?: number;
  userAgentData?: UserAgentDataLike;
};

const unavailable = (value: unknown) => {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return typeof value === "string" && value.trim() ? value.trim() : NOT_AVAILABLE;
};

function readGpu(): { vendor: string; renderer: string } {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    if (!gl) return { vendor: NOT_AVAILABLE, renderer: NOT_AVAILABLE };
    const extension = gl.getExtension("WEBGL_debug_renderer_info");
    if (!extension) return { vendor: NOT_AVAILABLE, renderer: NOT_AVAILABLE };
    return {
      vendor: unavailable(gl.getParameter(extension.UNMASKED_VENDOR_WEBGL)),
      renderer: unavailable(gl.getParameter(extension.UNMASKED_RENDERER_WEBGL)),
    };
  } catch {
    return { vendor: NOT_AVAILABLE, renderer: NOT_AVAILABLE };
  }
}

async function collectLocalSections(): Promise<SystemSection[]> {
  const nav = navigator as NavigatorExtended;
  let clientHints = nav.userAgentData;
  try {
    clientHints = await nav.userAgentData?.getHighEntropyValues?.([
      "architecture", "bitness", "mobile", "model", "platform",
    ]) ?? clientHints;
  } catch {
    // Alguns navegadores recusam client hints de alta entropia.
  }
  const gpu = readGpu();
  const architecture = [clientHints?.architecture, clientHints?.bitness].filter(Boolean).join(" ");
  const orientation = screen.orientation?.type?.replaceAll("-", " ") ?? NOT_AVAILABLE;

  return [
    {
      title: "Sistema e navegador",
      fields: [
        { label: "Sistema operacional", value: detectOS(nav.userAgent, clientHints?.platform ?? nav.platform) },
        { label: "Navegador", value: detectBrowser(nav.userAgent) },
        { label: "Plataforma", value: unavailable(clientHints?.platform ?? nav.platform) },
        { label: "Arquitetura", value: unavailable(architecture) },
        { label: "Modelo do dispositivo", value: unavailable(clientHints?.model) },
        { label: "Tipo de dispositivo", value: clientHints?.mobile === true ? "Móvel" : "Desktop / não informado como móvel" },
        { label: "User-Agent", value: unavailable(nav.userAgent) },
        { label: "Idioma", value: unavailable(nav.languages?.join(", ") ?? nav.language) },
        { label: "Fuso horário", value: unavailable(Intl.DateTimeFormat().resolvedOptions().timeZone) },
      ],
    },
    {
      title: "Hardware disponível",
      fields: [
        { label: "Processadores lógicos", value: unavailable(nav.hardwareConcurrency) },
        { label: "Memória aproximada", value: formatBytesApprox(nav.deviceMemory) },
        { label: "GPU / renderizador", value: gpu.renderer },
        { label: "Fabricante da GPU", value: gpu.vendor },
        { label: "Pontos de toque", value: unavailable(nav.maxTouchPoints) },
      ],
    },
    {
      title: "Tela e interface",
      fields: [
        { label: "Resolução da tela", value: `${screen.width} × ${screen.height} px` },
        { label: "Área disponível", value: `${screen.availWidth} × ${screen.availHeight} px` },
        { label: "Viewport", value: `${window.innerWidth} × ${window.innerHeight} px` },
        { label: "Escala de pixels", value: `${window.devicePixelRatio}×` },
        { label: "Profundidade de cor", value: `${screen.colorDepth} bits` },
        { label: "Orientação", value: orientation },
        { label: "Tema preferido", value: matchMedia("(prefers-color-scheme: dark)").matches ? "Escuro" : "Claro" },
        { label: "Movimento reduzido", value: matchMedia("(prefers-reduced-motion: reduce)").matches ? "Ativado" : "Desativado" },
      ],
    },
    {
      title: "Conexão local",
      fields: [
        { label: "Estado do navegador", value: nav.onLine ? "Online" : "Offline" },
        { label: "Cookies", value: nav.cookieEnabled ? "Disponíveis" : "Bloqueados" },
        { label: "HTTPS", value: window.isSecureContext ? "Conexão segura" : "Contexto não seguro" },
      ],
    },
  ];
}

function networkSection(data: PublicNetworkInfo): SystemSection {
  return {
    title: "Rede e região",
    fields: [
      { label: "IP público", value: data.ip },
      { label: "Tipo de IP", value: data.type },
      { label: "País", value: data.countryCode === NOT_AVAILABLE ? data.country : `${data.country} (${data.countryCode})` },
      { label: "Estado / região", value: formatRegion(data.region, data.regionCode), detail: "Localização aproximada pelo IP" },
      { label: "Cidade", value: data.city, detail: "Localização aproximada pelo IP" },
      { label: "Provedor", value: data.isp },
      { label: "Organização", value: data.organization },
      { label: "ASN", value: data.asn },
    ],
  };
}

export default function MeuSistemaPage() {
  const [localSections, setLocalSections] = useState<SystemSection[]>([]);
  const [network, setNetwork] = useState<NetworkState>({ status: "loading" });
  const [copied, setCopied] = useState("");
  const networkController = useRef<AbortController | null>(null);

  const loadNetwork = useCallback(async () => {
    setNetwork({ status: "loading" });
    networkController.current?.abort();
    const controller = new AbortController();
    networkController.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 8_000);
    try {
      setNetwork({ status: "success", data: await fetchPublicNetwork(fetch, controller.signal) });
    } catch (error) {
      setNetwork({ status: "error", message: error instanceof Error ? error.message : "Não foi possível consultar a rede." });
    } finally {
      window.clearTimeout(timeout);
    }
  }, []);

  useEffect(() => {
    let active = true;
    collectLocalSections().then((sections) => { if (active) setLocalSections(sections); });
    loadNetwork();
    return () => { active = false; networkController.current?.abort(); };
  }, [loadNetwork]);

  const sections = useMemo(
    () => network.status === "success" ? [...localSections, networkSection(network.data)] : localSections,
    [localSections, network],
  );

  const lookup = (section: string, label: string) =>
    sections.find((item) => item.title === section)?.fields.find((field) => field.label === label)?.value ?? "Carregando…";

  const copy = async (value: string, key: string) => {
    await navigator.clipboard.writeText(value);
    setCopied(key);
    window.setTimeout(() => setCopied(""), 1_500);
  };

  return (
    <ToolPage
      title="Meu sistema"
      description="Veja o que este navegador informa sobre seu dispositivo, tela e conexão."
      processingNotice={
        <div className="flex max-w-3xl items-start gap-2 text-xs leading-5 text-amber-300">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p>
            Os dados do dispositivo são lidos localmente. Ao abrir esta página, seu IP é consultado no{" "}
            <a className="underline underline-offset-2" href="https://ipwho.is/" target="_blank" rel="noreferrer">ipwho.is</a>{" "}
            para identificar IP público e região aproximada; nada é armazenado pelo NoClipCode.
          </p>
        </div>
      }
    >
      <div className="space-y-6">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Summary icon={Monitor} label="Sistema" value={lookup("Sistema e navegador", "Sistema operacional")} />
          <Summary icon={Cpu} label="Navegador" value={lookup("Sistema e navegador", "Navegador")} />
          <Summary icon={Wifi} label="IP público" value={network.status === "success" ? network.data.ip : network.status === "error" ? "Indisponível" : "Consultando…"} />
          <Summary icon={Globe2} label="Região aproximada" value={network.status === "success" ? formatRegion(network.data.region, network.data.regionCode) : network.status === "error" ? "Indisponível" : "Consultando…"} />
        </div>

        {localSections.length === 0 && <p role="status" className="rounded-lg border p-4 text-sm text-muted-foreground">Lendo informações disponíveis no navegador…</p>}

        <div className="grid gap-5 lg:grid-cols-2">
          {sections.map((section) => <InfoCard key={section.title} section={section} copied={copied} onCopy={copy} />)}
          <NetworkStatus state={network} onRetry={loadNetwork} />
        </div>

        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-4">
          <Button disabled={!sections.length} onClick={() => copy(buildSystemReport(sections), "report")}>
            {copied === "report" ? <Check /> : <Copy />}
            {copied === "report" ? "Relatório copiado" : "Copiar relatório completo"}
          </Button>
          <p className="text-xs text-muted-foreground">O relatório não inclui campos que o navegador não informou.</p>
        </div>
      </div>
    </ToolPage>
  );
}

function Summary({ icon: Icon, label, value }: { icon: typeof Monitor; label: string; value: string }) {
  return <Card><CardContent className="flex min-h-28 items-center gap-3 p-4"><Icon className="h-6 w-6 shrink-0 text-primary" /><div className="min-w-0"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 break-words font-semibold">{value}</p></div></CardContent></Card>;
}

function InfoCard({ section, copied, onCopy }: { section: SystemSection; copied: string; onCopy: (value: string, key: string) => Promise<void> }) {
  return <Card><CardHeader><CardTitle className="text-base">{section.title}</CardTitle></CardHeader><CardContent className="divide-y divide-border">{section.fields.map((field) => <InfoRow key={field.label} field={field} copied={copied} onCopy={onCopy} />)}</CardContent></Card>;
}

function InfoRow({ field, copied, onCopy }: { field: SystemField; copied: string; onCopy: (value: string, key: string) => Promise<void> }) {
  const key = `${field.label}:${field.value}`;
  return <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3"><div className="min-w-0"><p className="text-xs text-muted-foreground">{field.label}</p><p className="mt-1 break-words text-sm">{field.value}</p>{field.detail && <p className="mt-1 text-[11px] text-amber-300">{field.detail}</p>}</div><Button size="icon" variant="ghost" aria-label={`Copiar ${field.label}`} onClick={() => onCopy(field.value, key)}>{copied === key ? <Check /> : <Copy />}</Button></div>;
}

function NetworkStatus({ state, onRetry }: { state: NetworkState; onRetry: () => Promise<void> }) {
  if (state.status === "success") return null;
  if (state.status === "loading") return <Card><CardContent className="flex min-h-36 items-center gap-3 p-5" role="status"><RefreshCw className="h-5 w-5 animate-spin text-primary" /><div><p className="font-medium">Consultando IP público…</p><p className="text-xs text-muted-foreground">Solicitação segura para ipwho.is</p></div></CardContent></Card>;
  return <Card className="border-destructive/50"><CardContent className="space-y-3 p-5" role="alert"><p className="font-medium">Não foi possível consultar IP e região</p><p className="text-sm text-muted-foreground">{state.message}</p><Button variant="outline" onClick={() => onRetry()}><RefreshCw />Tentar novamente</Button></CardContent></Card>;
}
