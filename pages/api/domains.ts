import type { NextApiRequest, NextApiResponse } from "next";

const SITE_URL = "https://tempmailedu.io.vn";

const FALLBACK_DOMAINS = [
  { value: "vip.tempmailedu.io.vn", label: "vip.tempmailedu.io.vn", desc: "VIP" },
  { value: "pro.tempmailedu.io.vn", label: "pro.tempmailedu.io.vn", desc: "Pro" },
  { value: "tempmailedu.io.vn", label: "tempmailedu.io.vn", desc: "Standard" },
  { value: "depzaikhoaito.indevs.in", label: "depzaikhoaito.indevs.in", desc: "Indevs" },
  { value: "havardedu.indevs.in", label: "havardedu.indevs.in", desc: "Harvard" },
  { value: "havarduniversity.indevs.in", label: "havarduniversity.indevs.in", desc: "University" },
  { value: "mailedu.indevs.in", label: "mailedu.indevs.in", desc: "MailEdu" },
  { value: "tuanminh.indevs.in", label: "tuanminh.indevs.in", desc: "TuanMinh" },
  { value: "namthaison.id.vn", label: "namthaison.id.vn", desc: "NamThai" },
  { value: "mail.namthaison.id.vn", label: "mail.namthaison.id.vn", desc: "MailNT" },
];

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    const r = await fetch(SITE_URL, { signal: ctrl.signal });
    clearTimeout(timer);
    const html = await r.text();

    const domains = new Set<string>();
    const regex = /option\s+value="([^"]+\.([a-z]{2,}))"/gi;
    let match;
    while ((match = regex.exec(html)) !== null) {
      domains.add(match[1]);
    }

    if (domains.size === 0) {
      return res.status(200).json({ domains: FALLBACK_DOMAINS, source: "fallback" });
    }

    const result = Array.from(domains).map(d => ({
      value: d,
      label: `@${d}`,
      desc: d.includes("vip") ? "VIP" : d.includes("pro") ? "Pro" : d.includes("havar") ? "Harvard" : d.includes("indevs") ? "Indevs" : d.includes("namthai") ? "NamThai" : d.includes("tuanminh") ? "TuanMinh" : d.includes("mailedu") ? "MailEdu" : "Standard",
    }));

    res.status(200).json({ domains: result, source: "live" });
  } catch {
    res.status(200).json({ domains: FALLBACK_DOMAINS, source: "fallback" });
  }
}
