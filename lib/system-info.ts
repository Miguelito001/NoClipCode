export const NOT_AVAILABLE = "Não informado pelo navegador";

export interface SystemField {
  label: string;
  value: string;
  detail?: string;
}

export interface SystemSection {
  title: string;
  fields: SystemField[];
}

export interface PublicNetworkInfo {
  ip: string;
  type: string;
  country: string;
  countryCode: string;
  region: string;
  regionCode: string;
  city: string;
  asn: string;
  isp: string;
  organization: string;
}

const valueOrFallback = (value: unknown) =>
  typeof value === "string" && value.trim() ? value.trim() : NOT_AVAILABLE;

export function detectBrowser(userAgent: string): string {
  const browsers: Array<[RegExp, string]> = [
    [/Edg\/(\d+)/, "Microsoft Edge"],
    [/(?:OPR|Opera)\/(\d+)/, "Opera"],
    [/Firefox\/(\d+)/, "Mozilla Firefox"],
    [/Chrome\/(\d+)/, "Google Chrome"],
    [/Version\/(\d+(?:\.\d+)?).*Safari\//, "Safari"],
  ];
  for (const [pattern, name] of browsers) {
    const match = userAgent.match(pattern);
    if (match) return `${name} ${match[1].split(".")[0]}`;
  }
  return NOT_AVAILABLE;
}

export function detectOS(userAgent: string, platform = ""): string {
  const android = userAgent.match(/Android\s+([\d.]+)/i);
  if (android) return `Android ${android[1]}`;

  const ios = userAgent.match(/(?:iPhone OS|CPU (?:iPhone )?OS)\s+([\d_]+)/i);
  if (ios) return `iOS ${ios[1].replaceAll("_", ".")}`;

  if (/Windows NT/i.test(userAgent) || /^Win/i.test(platform)) {
    const version = userAgent.match(/Windows NT\s+([\d.]+)/i)?.[1];
    const names: Record<string, string> = {
      "10.0": "Windows 10/11",
      "6.3": "Windows 8.1",
      "6.2": "Windows 8",
      "6.1": "Windows 7",
    };
    return names[version ?? ""] ?? "Windows";
  }

  const mac = userAgent.match(/Mac OS X\s+([\d_]+)/i);
  if (mac) return `macOS ${mac[1].replaceAll("_", ".")}`;
  if (/Mac/i.test(platform)) return "macOS";
  if (/Linux/i.test(userAgent) || /Linux/i.test(platform)) return "Linux";
  return NOT_AVAILABLE;
}

export function formatBytesApprox(gigabytes?: number): string {
  return typeof gigabytes === "number" && Number.isFinite(gigabytes) && gigabytes > 0
    ? `~${gigabytes} GB`
    : NOT_AVAILABLE;
}

export function formatRegion(region: string, code: string): string {
  if (region === NOT_AVAILABLE) return NOT_AVAILABLE;
  return code !== NOT_AVAILABLE && code.toLocaleLowerCase() !== region.toLocaleLowerCase()
    ? `${region} (${code})`
    : region;
}

export const PUBLIC_NETWORK_ENDPOINT = "https://ipwho.is/?fields=ip,success,message,type,country,country_code,region,region_code,city,connection&lang=pt-BR";

export async function fetchPublicNetwork(
  fetcher: typeof fetch = fetch,
  signal?: AbortSignal,
): Promise<PublicNetworkInfo> {
  try {
    const response = await fetcher(PUBLIC_NETWORK_ENDPOINT, { signal, cache: "no-store" });
    if (!response.ok) throw new Error(`Serviço de rede indisponível (HTTP ${response.status}).`);
    return normalizePublicNetwork(await response.json());
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error("A consulta de rede demorou demais.");
    }
    throw error;
  }
}

export function normalizePublicNetwork(value: unknown): PublicNetworkInfo {
  if (!value || typeof value !== "object") throw new Error("Resposta de rede inválida.");
  const data = value as Record<string, unknown>;
  if (data.success === false) throw new Error(valueOrFallback(data.message));

  const ip = valueOrFallback(data.ip);
  if (ip === NOT_AVAILABLE) throw new Error("Resposta de rede sem endereço IP.");
  const connection = data.connection && typeof data.connection === "object"
    ? data.connection as Record<string, unknown>
    : {};
  const rawAsn = connection.asn;
  const asn = typeof rawAsn === "number" && Number.isFinite(rawAsn)
    ? `AS${rawAsn}`
    : typeof rawAsn === "string" && rawAsn.trim()
      ? rawAsn.toUpperCase().startsWith("AS") ? rawAsn.trim() : `AS${rawAsn.trim()}`
      : NOT_AVAILABLE;

  return {
    ip,
    type: valueOrFallback(data.type),
    country: valueOrFallback(data.country),
    countryCode: valueOrFallback(data.country_code),
    region: valueOrFallback(data.region),
    regionCode: valueOrFallback(data.region_code),
    city: valueOrFallback(data.city),
    asn,
    isp: valueOrFallback(connection.isp),
    organization: valueOrFallback(connection.org),
  };
}

export function buildSystemReport(sections: SystemSection[]): string {
  const body = sections.flatMap((section) => {
    const fields = section.fields.filter((field) => field.value !== NOT_AVAILABLE);
    if (!fields.length) return [];
    return [`## ${section.title}`, ...fields.map((field) => `${field.label}: ${field.value}`), ""];
  });
  return ["NoClipCode — Meu sistema", "", ...body, "Localização aproximada pelo IP."].join("\n").trim();
}
