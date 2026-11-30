import { describe, expect, it } from "vitest";
import {
  NOT_AVAILABLE,
  buildSystemReport,
  fetchPublicNetwork,
  formatRegion,
  detectBrowser,
  detectOS,
  formatBytesApprox,
  normalizePublicNetwork,
  type SystemSection,
} from "./system-info";

describe("detectBrowser", () => {
  it.each([
    ["Mozilla/5.0 Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0", "Microsoft Edge 130"],
    ["Mozilla/5.0 Chrome/129.0.0.0 Safari/537.36", "Google Chrome 129"],
    ["Mozilla/5.0 Firefox/131.0", "Mozilla Firefox 131"],
    ["Mozilla/5.0 Version/18.0 Safari/605.1.15", "Safari 18"],
  ])("identifica %s", (userAgent, expected) => {
    expect(detectBrowser(userAgent)).toBe(expected);
  });

  it("usa fallback quando o navegador não informa o modelo", () => {
    expect(detectBrowser("")).toBe(NOT_AVAILABLE);
  });
});

describe("detectOS", () => {
  it.each([
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64)", "Win32", "Windows 10/11"],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", "MacIntel", "macOS 10.15.7"],
    ["Mozilla/5.0 (Linux; Android 15; Pixel 9)", "Linux armv8l", "Android 15"],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)", "iPhone", "iOS 18.1"],
    ["Mozilla/5.0 (X11; Linux x86_64)", "Linux x86_64", "Linux"],
  ])("detecta o sistema sem criar um identificador", (userAgent, platform, expected) => {
    expect(detectOS(userAgent, platform)).toBe(expected);
  });

  it("usa fallback quando plataforma e UA estão vazios", () => {
    expect(detectOS("", "")).toBe(NOT_AVAILABLE);
  });
});

describe("formatBytesApprox", () => {
  it("marca a memória como estimativa", () => expect(formatBytesApprox(8)).toBe("~8 GB"));
  it("não inventa memória ausente", () => expect(formatBytesApprox()).toBe(NOT_AVAILABLE));
});

describe("normalizePublicNetwork", () => {
  it("normaliza somente os campos de rede autorizados", () => {
    expect(normalizePublicNetwork({
      success: true,
      ip: "203.0.113.10",
      type: "IPv4",
      country: "Brasil",
      country_code: "BR",
      region: "São Paulo",
      region_code: "SP",
      city: "Campinas",
      connection: { asn: 64500, isp: "Exemplo Fibra", org: "Exemplo SA" },
      latitude: -23.5,
    })).toEqual({
      ip: "203.0.113.10",
      type: "IPv4",
      country: "Brasil",
      countryCode: "BR",
      region: "São Paulo",
      regionCode: "SP",
      city: "Campinas",
      asn: "AS64500",
      isp: "Exemplo Fibra",
      organization: "Exemplo SA",
    });
  });

  it("aceita conexão sem ASN e ISP", () => {
    expect(normalizePublicNetwork({ success: true, ip: "2001:db8::1", type: "IPv6" })).toMatchObject({
      ip: "2001:db8::1",
      type: "IPv6",
      asn: NOT_AVAILABLE,
      isp: NOT_AVAILABLE,
    });
  });

  it.each([
    [null, "Resposta de rede inválida."],
    [{ success: false, message: "Limite excedido" }, "Limite excedido"],
    [{ success: true }, "Resposta de rede sem endereço IP."],
  ])("rejeita resposta inválida %#", (value, message) => {
    expect(() => normalizePublicNetwork(value)).toThrow(message);
  });
});

describe("buildSystemReport", () => {
  it("gera um relatório sem os campos indisponíveis", () => {
    const sections: SystemSection[] = [
      { title: "Sistema e navegador", fields: [
        { label: "Sistema", value: "Windows 10/11" },
        { label: "Arquitetura", value: NOT_AVAILABLE },
      ] },
      { title: "Rede e região", fields: [
        { label: "IP público", value: "203.0.113.10" },
        { label: "Estado", value: "São Paulo (SP)" },
      ] },
    ];

    const report = buildSystemReport(sections);
    expect(report).toContain("## Sistema e navegador");
    expect(report).toContain("Sistema: Windows 10/11");
    expect(report).not.toContain("Arquitetura");
    expect(report).toContain("Localização aproximada pelo IP.");
  });
});

describe("formatRegion", () => {
  it("combina estado e sigla", () => expect(formatRegion("São Paulo", "SP")).toBe("São Paulo (SP)"));
  it("não duplica a sigla", () => expect(formatRegion("SP", "SP")).toBe("SP"));
  it("preserva o fallback", () => expect(formatRegion(NOT_AVAILABLE, NOT_AVAILABLE)).toBe(NOT_AVAILABLE));
});

describe("fetchPublicNetwork", () => {
  it("consulta somente o endpoint e os campos autorizados", async () => {
    let requested = "";
    const result = await fetchPublicNetwork(async (input) => {
      requested = String(input);
      return new Response(JSON.stringify({ success: true, ip: "203.0.113.10", region: "São Paulo" }));
    });

    expect(requested).toBe("https://ipwho.is/?fields=ip,success,message,type,country,country_code,region,region_code,city,connection&lang=pt-BR");
    expect(result.ip).toBe("203.0.113.10");
  });

  it("rejeita erro HTTP sem aceitar dados parciais", async () => {
    await expect(fetchPublicNetwork(async () => new Response("indisponível", { status: 429 })))
      .rejects.toThrow("Serviço de rede indisponível (HTTP 429).");
  });

  it("traduz cancelamento por timeout", async () => {
    const error = new DOMException("aborted", "AbortError");
    await expect(fetchPublicNetwork(async () => { throw error; }))
      .rejects.toThrow("A consulta de rede demorou demais.");
  });
});
