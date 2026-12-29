import type { NextApiRequest, NextApiResponse } from "next";
import dns from "dns";

const dnsResolve = (domain: string, type: string): Promise<dns.MxRecord[]> =>
  new Promise((resolve, reject) => {
    // @ts-ignore
    dns.resolve(domain, type, (err: any, records: any) => {
      if (err) reject(err);
      else resolve(records);
    });
  });

const dnsResolveA = (domain: string): Promise<string[]> =>
  new Promise((resolve, reject) => {
    dns.resolve4(domain, (err, addresses) => {
      if (err) reject(err);
      else resolve(addresses);
    });
  });

const dnsResolveNS = (domain: string): Promise<string[]> =>
  new Promise((resolve, reject) => {
    dns.resolveNs(domain, (err, servers) => {
      if (err) reject(err);
      else resolve(servers);
    });
  });

const dnsResolveTXT = (domain: string): Promise<string[][]> =>
  new Promise((resolve, reject) => {
    dns.resolveTxt(domain, (err, records) => {
      if (err) reject(err);
      else resolve(records);
    });
  });

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { domain } = req.query;
  if (!domain || typeof domain !== "string") {
    return res.status(400).json({ error: "Missing domain param" });
  }

  const clean = domain.trim().toLowerCase();
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(clean)) {
    return res.status(400).json({ error: "Invalid domain format" });
  }

  const result: any = { domain: clean, mx: [], a: [], ns: [], txt: [], smtp: null, error: null };

  try {
    result.mx = await dnsResolve(clean, "MX");
    result.mx.sort((a: any, b: any) => a.priority - b.priority);
  } catch { result.mx = []; }

  try {
    // resolve A for each MX exchange
    const mxHosts = result.mx.map((m: any) => m.exchange);
    const aRecords: Record<string, string[]> = {};
    for (const host of mxHosts) {
      try {
        aRecords[host] = await dnsResolveA(host);
      } catch {
        aRecords[host] = [];
      }
    }
    result.smtp = { servers: result.mx.map((m: any) => ({
      host: m.exchange,
      priority: m.priority,
      ips: aRecords[m.exchange] || [],
    }))};
  } catch { result.smtp = null; }

  try { result.ns = await dnsResolveNS(clean); } catch { result.ns = []; }
  try {
    const txtRaw = await dnsResolveTXT(clean);
    result.txt = txtRaw.map((r: any) => r.join(""));
  } catch { result.txt = []; }

  res.status(200).json(result);
}
