import type { NextPage } from "next";
import Head from "next/head";
import { useState, useEffect, useCallback, useRef } from "react";

interface Email {
  subject: string;
  from: string;
  sender?: string;
  raw_email: string;
  body?: string;
  html?: string;
  content?: string;
  createdAt: string;
  created_at?: string;
}

const API_URL = "https://tempmail-email-worker.khohu2220.workers.dev/api/emails";
const REFRESH_INTERVAL = 10000;

function decodeQuotedPrintable(str: string): string {
  str = str.replace(/=\r?\n/g, "");
  str = str.replace(/=([a-fA-F0-9]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  try { return decodeURIComponent(escape(str)); } catch { return str; }
}

function cleanSender(rawFrom: string): string {
  if (!rawFrom) return "Unknown Sender";
  let decoded = rawFrom.replace(/=\?([a-zA-Z0-9-]+)\?([B|Q])\?(.+?)\?=/gi, (match, charset, encoding, text) => {
    if (encoding.toUpperCase() === "B") {
      try { return new TextDecoder(charset).decode(Uint8Array.from(atob(text), c => c.charCodeAt(0))); } catch { return match; }
    } else if (encoding.toUpperCase() === "Q") {
      return text.replace(/_/g, " ").replace(/=([0-9A-F]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
    }
    return match;
  });
  const emailMatch = decoded.match(/<([^>]+)>/);
  if (emailMatch?.[1]) return emailMatch[1];
  return decoded.replace(/^"|"$/g, "").trim();
}

function extractCleanContent(raw: string): string {
  if (!raw) return '<div style="text-align:center;padding:40px;color:#666">Không có nội dung</div>';
  let boundary: string | null = null;
  for (const line of raw.split("\n")) {
    if (line.trim().startsWith("--")) { boundary = line.trim(); break; }
  }
  let contentToParse = raw;
  if (boundary) {
    const parts = raw.split(boundary);
    for (const part of parts) {
      if (part.includes("Content-Type: text/html")) { contentToParse = part; break; }
    }
  }
  const splitContent = contentToParse.split(/\r\n\r\n|\n\n/);
  let bodyOnly = splitContent.length > 1 ? splitContent.slice(1).join("\n\n") : contentToParse;
  if (contentToParse.includes("quoted-printable")) bodyOnly = decodeQuotedPrintable(bodyOnly);
  else if (contentToParse.includes("base64")) { try { bodyOnly = decodeURIComponent(escape(atob(bodyOnly.replace(/\s/g, "")))); } catch {} }
  if (boundary) bodyOnly = bodyOnly.replace(boundary + "--", "").trim();
  return bodyOnly;
}

function decodeSubject(raw: string): string {
  if (!raw) return "(Không tiêu đề)";
  return raw.replace(/=\?([a-zA-Z0-9-]+)\?([B|Q])\?(.+?)\?=/gi, (match, charset, encoding, text) => {
    if (encoding.toUpperCase() === "B") {
      try { return new TextDecoder(charset).decode(Uint8Array.from(atob(text), c => c.charCodeAt(0))); } catch { return match; }
    } else if (encoding.toUpperCase() === "Q") {
      return text.replace(/_/g, " ").replace(/=([0-9A-F]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
    }
    return match;
  });
}

const Home: NextPage = () => {
  const [domain, setDomain] = useState("");
  const [username, setUsername] = useState("");
  const [fullEmail, setFullEmail] = useState("");
  const [emails, setEmails] = useState<Email[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showInbox, setShowInbox] = useState(false);
  const [selectedEmail, setSelectedEmail] = useState<Email | null>(null);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const [toastType, setToastType] = useState<"success" | "error" | "info">("info");
  const [domains, setDomains] = useState<string[]>([]);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    fetch("/api/domains").then(r => r.json()).then(d => {
      if (d.domains?.length) setDomains(d.domains.map((x: any) => x.value));
    }).catch(() => {
      setDomains(["vip.tempmailedu.io.vn","pro.tempmailedu.io.vn","tempmailedu.io.vn","depzaikhoaito.indevs.in","havardedu.indevs.in","havarduniversity.indevs.in","mailedu.indevs.in","tuanminh.indevs.in","namthaison.id.vn","mail.namthaison.id.vn"]);
    });
  }, []);

  const toast = useCallback((msg: string, type: "success" | "error" | "info" = "info") => {
    setToastMsg(msg); setToastType(type);
    setTimeout(() => setToastMsg(""), 3000);
  }, []);

  const handleLogin = useCallback(() => {
    if (!username.trim() || !domain) { toast("Vui lòng nhập đủ thông tin!", "error"); return; }
    const clean = username.toLowerCase().replace(/[^a-z0-9._-]/g, "");
    const email = `${clean}@${domain}`;
    setFullEmail(email);
    setShowInbox(true);
    setTimeout(() => fetchEmails(email), 100);
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = setInterval(() => fetchEmails(email), REFRESH_INTERVAL);
  }, [username, domain, toast]);

  const handleLogout = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    setEmails([]); setShowInbox(false); setFullEmail(""); setUsername(""); setDomain("");
  }, []);

  const handleRandom = useCallback(() => {
    const r = Math.random().toString(36).substring(7);
    setUsername(`user${r}`);
    if (!domain && domains.length) setDomain(domains[Math.floor(Math.random() * domains.length)]);
  }, [domain, domains]);

  const fetchEmails = useCallback(async (email?: string) => {
    const addr = email || fullEmail;
    if (!addr) return;
    setIsLoading(true);
    try {
      let success = false;
      for (let i = 0; i < 2; i++) {
        try {
          const ctrl = new AbortController();
          const t = setTimeout(() => ctrl.abort(), 8000);
          const res = await fetch(`${API_URL}?address=${encodeURIComponent(addr)}`, { signal: ctrl.signal });
          clearTimeout(t);
          if (res.ok) {
            const data = await res.json();
            const rawList = data.emails || data || [];
            const cleanList = (Array.isArray(rawList) ? rawList : []).map((e: Email) => ({
              ...e,
              subject: decodeSubject(e.subject || ""),
              from: cleanSender(e.from || e.sender || ""),
              content: extractCleanContent(e.raw_email || e.body || e.html || ""),
              createdAt: e.createdAt || e.created_at || new Date().toISOString(),
            }));
            setEmails(cleanList);
            success = true;
            break;
          }
        } catch { await new Promise(r => setTimeout(r, 1000)); }
      }
      if (!success) toast("Lỗi kết nối mạng", "error");
    } finally { setIsLoading(false); }
  }, [fullEmail, toast]);

  const handleRefresh = useCallback(() => { fetchEmails(); toast("Đang làm mới...", "info"); }, [fetchEmails, toast]);
  const handleCopy = useCallback(() => { navigator.clipboard.writeText(fullEmail); toast("Đã sao chép!", "success"); }, [fullEmail, toast]);

  const openEmail = useCallback((email: Email) => { setSelectedEmail(email); setShowEmailModal(true); }, []);
  const closeEmailModal = useCallback(() => { setShowEmailModal(false); setSelectedEmail(null); }, []);

  const canLogin = username.trim().length > 0 && domain.length > 0;

  return (
    <>
      <Head>
        <title>TempMail Pro - Hộp thư Ẩn danh</title>
        <meta name="description" content="Hệ thống Email Ẩn danh - Nhanh - Miễn phí" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
        <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css" />
      </Head>

      <div className="app-bg" />

      {/* Toast */}
      {toastMsg && (
        <div className="toast-container">
          <div className={`toast toast-${toastType}`}>
            <i className={`fas ${toastType === "success" ? "fa-check-circle" : toastType === "error" ? "fa-exclamation-circle" : "fa-info-circle"}`} />
            <span>{toastMsg}</span>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="app-header">
        <div className="header-row">
          <div className="header-logo">
            <div className="logo-icon">
              <i className="fas fa-paper-plane" />
            </div>
            <div className="logo-text">
              <div className="logo-title-row">
                <h1 className="logo-title">TempMail Pro</h1>
                <span className="dev-badge">Dev: Tuấn Minh</span>
              </div>
              <p className="logo-sub">Hệ thống Email Ẩn danh - Nhanh - Miễn phí</p>
            </div>
          </div>
        </div>
        <button className="guide-link" onClick={() => setShowGuide(true)}>
          <i className="far fa-question-circle" /> Hướng dẫn sử dụng & Lưu ý
        </button>
      </header>

      <main className="app-main">
        {/* Login Card */}
        {!showInbox && (
          <div className="glass-card login-card">
            <div className="card-field">
              <label className="field-label"><span className="field-num">1</span> Chọn Tên miền</label>
              <select
                className="field-select"
                value={domain}
                onChange={e => setDomain(e.target.value)}
              >
                <option value="" disabled>-- Chọn Domain --</option>
                {domains.map(d => <option key={d} value={d}>@{d}</option>)}
              </select>
            </div>

            <div className="card-field">
              <label className="field-label"><span className="field-num">2</span> Tên người dùng</label>
              <div className="input-wrap">
                <i className="fas fa-user input-icon" />
                <input
                  type="text"
                  className="field-input"
                  value={username}
                  onChange={e => setUsername(e.target.value.replace(/[^a-zA-Z0-9._-]/g, ""))}
                  onKeyDown={e => e.key === "Enter" && canLogin && handleLogin()}
                  placeholder="Nhập tên mail bạn muốn..."
                  autoComplete="off"
                />
              </div>
            </div>

            <div className="card-actions">
              <button className="btn btn-random" onClick={handleRandom}>
                <i className="fas fa-dice" /> Ngẫu nhiên
              </button>
              <button className="btn btn-access" onClick={handleLogin} disabled={!canLogin}>
                Truy cập Hòm thư <i className="fas fa-arrow-right" />
              </button>
            </div>
          </div>
        )}

        {/* Inbox Card */}
        {showInbox && (
          <div className="glass-card inbox-card">
            <div className="inbox-top">
              <div className="inbox-user">
                <div className="user-avatar">
                  <i className="fas fa-user" />
                </div>
                <div className="user-info">
                  <p className="user-email">{fullEmail}</p>
                  <div className="user-meta">
                    <span className="status-online"><i className="fas fa-circle" /> Online</span>
                    <span className="meta-dot" />
                    <span>{emails.length} thư</span>
                  </div>
                </div>
              </div>
              <div className="inbox-btns">
                <button className="ibtn" onClick={handleCopy} title="Sao chép"><i className="fas fa-copy" /></button>
                <button className="ibtn ibtn-refresh" onClick={handleRefresh} title="Làm mới"><i className={`fas fa-sync-alt ${isLoading ? "fa-spin" : ""}`} /></button>
                <button className="ibtn ibtn-logout" onClick={handleLogout} title="Thoát"><i className="fas fa-sign-out-alt" /></button>
              </div>
            </div>

            <div className={`inbox-body ${isLoading ? "scan-line loading" : ""}`}>
              {emails.length === 0 ? (
                <div className="empty-inbox">
                  <i className="fas fa-inbox" />
                  <p>{isLoading ? "Đang tải..." : "Chưa có thư nào"}</p>
                  <p className="empty-sub">{isLoading ? "Vui lòng chờ..." : "Đang chờ thư đến..."}</p>
                </div>
              ) : (
                emails.map((email, idx) => (
                  <div key={idx} className="email-row" onClick={() => openEmail(email)}>
                    <div className="email-row-top">
                      <h4 className="email-from">{email.from}</h4>
                      <div className="email-time">
                        <span>{new Date(email.createdAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}</span>
                        <span className="email-date">{new Date(email.createdAt).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" })}</span>
                      </div>
                    </div>
                    <p className="email-subject">{email.subject}</p>
                    <p className="email-hint">Bấm để xem nội dung...</p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </main>

      {/* Email Modal */}
      {showEmailModal && selectedEmail && (
        <div className="modal-overlay" onClick={closeEmailModal}>
          <div className="email-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-header-info">
                <h3 className="modal-subject">{selectedEmail.subject}</h3>
                <p className="modal-sender">Người gửi: {selectedEmail.from}</p>
                <p className="modal-date">
                  Thời gian: {new Date(selectedEmail.createdAt).toLocaleString("vi-VN", {
                    hour: "2-digit", minute: "2-digit", second: "2-digit",
                    day: "2-digit", month: "2-digit", year: "numeric"
                  })}
                </p>
              </div>
              <button className="modal-close" onClick={closeEmailModal}>
                <i className="fas fa-times" />
              </button>
            </div>
            <div className="modal-body">
              <iframe
                srcDoc={`<meta charset="utf-8"><base target="_blank" style="font-family:sans-serif;font-size:14px;line-height:1.6;color:#1a1a2e">${selectedEmail.content || ""}</iframe>`}
                className="email-iframe"
                sandbox="allow-same-origin allow-popups"
                title="Email content"
              />
            </div>
          </div>
        </div>
      )}

      {/* Guide Modal */}
      {showGuide && (
        <div className="modal-overlay" onClick={() => setShowGuide(false)}>
          <div className="guide-modal" onClick={e => e.stopPropagation()}>
            <div className="guide-header">
              <h3><i className="fas fa-book text-indigo" /> Hướng dẫn & Lưu ý</h3>
              <button className="modal-close" onClick={() => setShowGuide(false)}><i className="fas fa-times" /></button>
            </div>
            <div className="guide-body">
              <div className="guide-section">
                <h4><span className="guide-num bg-indigo">1</span> Tính năng nổi bật</h4>
                <ul>
                  <li><strong>Lưu trữ 30 ngày:</strong> Nhập lại đúng <strong>Tên + Domain</strong> cũ để xem lại thư.</li>
                  <li><strong>Tốc độ siêu tốc:</strong> Nhận thư <strong>2-3 giây</strong>.</li>
                  <li><strong>Tự động làm mới:</strong> Refresh mỗi 10 giây.</li>
                  <li><strong>Hiển thị chuẩn:</strong> Xem email gốc 100% không lỗi font/ảnh.</li>
                </ul>
              </div>
              <div className="guide-section">
                <h4><span className="guide-num bg-purple">2</span> Mẹo sử dụng</h4>
                <ul>
                  <li>Cần gấp? Bấm nút <strong><i className="fas fa-sync-alt" /> Làm mới</strong> thủ công.</li>
                  <li>Chọn các tên miền &quot;Độc quyền&quot; để ít bị chặn.</li>
                </ul>
              </div>
              <div className="guide-warning">
                <h4><i className="fas fa-exclamation-triangle" /> Lưu ý Quan trọng</h4>
                <p>Email Công khai - Vui lòng <strong>không dùng</strong> cho tài khoản quan trọng.</p>
              </div>
            </div>
            <div className="guide-footer">
              <button className="btn btn-ok" onClick={() => setShowGuide(false)}>Đã hiểu</button>
            </div>
          </div>
        </div>
      )}

      <style jsx global>{`
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        html { -webkit-text-size-adjust: 100%; }
        body {
          background: #0f172a; color: #e2e8f0;
          font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
          min-height: 100vh; min-height: 100dvh;
          overflow-x: hidden; -webkit-font-smoothing: antialiased;
          -webkit-tap-highlight-color: transparent;
        }
        a { color: inherit; text-decoration: none; }
        select, input { font-family: inherit; }
        ::selection { background: rgba(99,102,241,.35); color: #fff; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #334155; border-radius: 3px; }

        .app-bg {
          position: fixed; inset: 0; z-index: -10; overflow: hidden;
          background: radial-gradient(ellipse at top, rgba(99,102,241,.12) 0%, #0f172a 50%, #020617 100%);
        }

        .glass-card {
          background: linear-gradient(135deg, hsla(217,33%,17%,.95), hsla(217,33%,12%,.98));
          backdrop-filter: blur(20px);
          border: 1px solid hsla(217,33%,30%,.4);
          box-shadow: 0 8px 32px rgba(0,0,0,.5);
          border-radius: 20px;
        }

        /* Header */
        .app-header { text-align: center; padding: 32px 16px 16px; }
        .header-row { display: flex; justify-content: center; }
        .header-logo { display: flex; align-items: center; gap: 12px; }
        .logo-icon {
          width: 48px; height: 48px; border-radius: 14px;
          background: linear-gradient(135deg, #6366f1, #9333ea);
          display: grid; place-items: center; color: #fff; font-size: 20px;
          box-shadow: 0 4px 16px rgba(99,102,241,.35);
          ring: 2px solid rgba(255,255,255,.1);
        }
        .logo-text { text-align: left; }
        .logo-title-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
        .logo-title {
          font-size: clamp(1.4rem, 5vw, 1.8rem); font-weight: 800;
          background: linear-gradient(135deg, #818cf8, #c084fc);
          -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;
        }
        .dev-badge {
          padding: 2px 8px; border-radius: 6px;
          background: rgba(99,102,241,.2); color: #a5b4fc;
          font-size: 10px; font-weight: 700; border: 1px solid rgba(99,102,241,.3);
          text-transform: uppercase; letter-spacing: .5px;
        }
        .logo-sub { font-size: 12px; color: #94a3b8; margin-top: 2px; }
        .guide-link {
          display: inline-flex; align-items: center; gap: 4px;
          margin-top: 12px; font-size: 13px; color: #94a3b8;
          border: none; background: none; cursor: pointer;
          border-bottom: 1px dashed #475569; padding-bottom: 2px;
          transition: color .2s;
          font-family: inherit;
        }
        .guide-link:hover { color: #fff; border-color: #fff; }

        /* Main */
        .app-main { width: 100%; max-width: 640px; margin: 0 auto; padding: 0 16px 40px; }

        /* Login Card */
        .login-card { padding: 28px 24px; animation: fadeSlideUp .4s ease-out; }
        .card-field { margin-bottom: 20px; }
        .field-label {
          display: flex; align-items: center; gap: 8px;
          font-size: 11px; font-weight: 700; color: #94a3b8;
          text-transform: uppercase; letter-spacing: .8px; margin-bottom: 8px; margin-left: 4px;
        }
        .field-num {
          width: 20px; height: 20px; border-radius: 50%;
          background: #6366f1; color: #fff; font-size: 10px; font-weight: 800;
          display: inline-grid; place-items: center;
        }
        .field-select {
          width: 100%; background: rgba(15,23,42,.5); border: 1px solid #334155;
          border-radius: 14px; padding: 14px 44px 14px 16px; color: #e2e8f0;
          font-size: 15px; font-weight: 500; cursor: pointer;
          appearance: none; outline: none; transition: border-color .2s;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%2394a3b8'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'/%3E%3C/svg%3E");
          background-repeat: no-repeat; background-position: right 16px center; background-size: 20px;
        }
        .field-select:focus { border-color: #6366f1; }
        .field-select option { background: #1e293b; color: #e2e8f0; }
        .input-wrap { position: relative; }
        .input-icon { position: absolute; left: 16px; top: 50%; transform: translateY(-50%); color: #64748b; font-size: 14px; pointer-events: none; }
        .field-input {
          width: 100%; background: rgba(15,23,42,.5); border: 1px solid #334155;
          border-radius: 14px; padding: 14px 16px 14px 44px; color: #e2e8f0;
          font-size: 15px; outline: none; transition: border-color .2s;
        }
        .field-input:focus { border-color: #6366f1; }
        .field-input::placeholder { color: #64748b; }

        .card-actions { display: flex; gap: 12px; padding-top: 8px; }

        /* Buttons */
        .btn {
          display: inline-flex; align-items: center; justify-content: center; gap: 8px;
          border: none; border-radius: 14px; font-family: inherit;
          font-weight: 700; font-size: 15px; cursor: pointer;
          transition: all .2s; padding: 14px 20px;
        }
        .btn-random {
          background: #334155; color: #e2e8f0; flex-shrink: 0;
        }
        .btn-random:hover { background: #475569; }
        .btn-access {
          flex: 1; background: linear-gradient(135deg, #4f46e5, #7c3aed);
          color: #fff; box-shadow: 0 4px 16px rgba(99,102,241,.25);
        }
        .btn-access:hover { opacity: .9; }
        .btn-access:disabled { opacity: .4; cursor: not-allowed; }
        .btn-ok {
          background: #334155; color: #fff; padding: 10px 28px;
        }
        .btn-ok:hover { background: #475569; }

        /* Inbox Card */
        .inbox-card { overflow: hidden; animation: fadeSlideUp .4s ease-out; }
        .inbox-top {
          display: flex; justify-content: space-between; align-items: center;
          padding: 16px 20px; border-bottom: 1px solid rgba(51,65,85,.5);
          background: rgba(30,41,55,.4); gap: 12px;
        }
        .inbox-user { display: flex; align-items: center; gap: 12px; min-width: 0; flex: 1; }
        .user-avatar {
          width: 40px; height: 40px; border-radius: 50%; flex-shrink: 0;
          background: linear-gradient(135deg, #6366f1, #9333ea);
          display: grid; place-items: center; color: #fff; font-size: 16px;
        }
        .user-info { min-width: 0; }
        .user-email { font-size: 14px; font-weight: 700; color: #fff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .user-meta { display: flex; align-items: center; gap: 8px; font-size: 12px; color: #94a3b8; margin-top: 2px; }
        .status-online { display: flex; align-items: center; gap: 4px; color: #34d399; }
        .status-online i { font-size: 8px; }
        .meta-dot { width: 4px; height: 4px; border-radius: 50%; background: #475569; }

        .inbox-btns { display: flex; gap: 6px; flex-shrink: 0; }
        .ibtn {
          width: 36px; height: 36px; border-radius: 10px; border: none;
          display: grid; place-items: center; cursor: pointer;
          color: #94a3b8; background: rgba(51,65,85,.45);
          transition: all .15s; font-size: 14px;
        }
        .ibtn:hover { color: #fff; background: #475569; }
        .ibtn-refresh { color: #818cf8; }
        .ibtn-refresh:hover { color: #a5b4fc; background: rgba(99,102,241,.15); }
        .ibtn-logout { color: #f87171; }
        .ibtn-logout:hover { color: #fca5a5; background: rgba(239,68,68,.15); }

        .inbox-body { min-height: 300px; max-height: 60vh; overflow-y: auto; position: relative; }
        .inbox-body.scan-line::before {
          content: ""; position: absolute; top: 0; left: -100%; width: 100%; height: 3px;
          background: linear-gradient(90deg, transparent, #06b6d4, #818cf8, #c084fc, transparent);
          animation: scan 1.5s infinite; z-index: 2;
        }

        .empty-inbox {
          display: flex; flex-direction: column; align-items: center; justify-content: center;
          padding: 60px 20px; color: #64748b; text-align: center;
        }
        .empty-inbox i { font-size: 48px; margin-bottom: 12px; opacity: .3; }
        .empty-inbox p { font-size: 15px; font-weight: 600; }
        .empty-sub { font-size: 12px; opacity: .5; margin-top: 4px; }

        .email-row {
          padding: 16px 20px; cursor: pointer;
          border-bottom: 1px solid rgba(51,65,85,.4);
          transition: background .15s;
        }
        .email-row:hover { background: rgba(30,41,55,.5); }
        .email-row:last-child { border-bottom: none; }
        .email-row-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; margin-bottom: 4px; }
        .email-from {
          font-size: 14px; font-weight: 700; color: #e2e8f0;
          overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
          flex: 1; min-width: 0;
        }
        .email-row:hover .email-from { color: #818cf8; }
        .email-time { text-align: right; flex-shrink: 0; }
        .email-time span { display: block; font-family: 'JetBrains Mono', monospace; font-size: 12px; color: #94a3b8; }
        .email-date { font-size: 10px !important; color: #475569 !important; }
        .email-subject { font-size: 14px; font-weight: 600; color: #fff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; opacity: .9; }
        .email-hint { font-size: 12px; color: #475569; margin-top: 4px; }

        /* Modals */
        .modal-overlay {
          position: fixed; inset: 0; z-index: 50;
          background: rgba(0,0,0,.85); backdrop-filter: blur(8px);
          display: flex; align-items: center; justify-content: center;
          padding: 16px; animation: fadeIn .2s ease-out;
        }

        /* Email Modal */
        .email-modal {
          background: #fff; width: 100%; max-width: 800px;
          height: 90vh; display: flex; flex-direction: column;
          border-radius: 20px; overflow: hidden;
          animation: scaleIn .25s ease-out;
          box-shadow: 0 24px 64px rgba(0,0,0,.5);
        }
        .modal-header {
          display: flex; justify-content: space-between; align-items: flex-start;
          padding: 20px 24px; border-bottom: 1px solid #e2e8f0;
          background: #0f172a; flex-shrink: 0; gap: 12px;
        }
        .modal-header-info { min-width: 0; flex: 1; }
        .modal-subject { font-size: 18px; font-weight: 800; color: #fff; line-height: 1.3; word-break: break-word; }
        .modal-sender { font-size: 13px; color: #a5b4fc; margin-top: 8px; font-weight: 500; }
        .modal-date { font-size: 12px; color: #94a3b8; font-family: 'JetBrains Mono', monospace; margin-top: 4px; }
        .modal-close {
          width: 36px; height: 36px; border-radius: 10px; border: none;
          background: #334155; color: #94a3b8; cursor: pointer;
          display: grid; place-items: center; transition: all .15s; flex-shrink: 0;
        }
        .modal-close:hover { background: #ef4444; color: #fff; }
        .modal-body { flex: 1; background: #fff; position: relative; }
        .email-iframe { width: 100%; height: 100%; border: 0; position: absolute; inset: 0; }

        /* Guide Modal */
        .guide-modal {
          background: linear-gradient(135deg, hsla(217,33%,17%,.98), hsla(217,33%,10%,.99));
          border: 1px solid hsla(217,33%,30%,.4);
          width: 100%; max-width: 520px;
          border-radius: 20px; overflow: hidden;
          animation: scaleIn .25s ease-out;
          display: flex; flex-direction: column;
          max-height: 90vh;
        }
        .guide-header {
          display: flex; justify-content: space-between; align-items: center;
          padding: 20px 24px; border-bottom: 1px solid #334155;
          background: rgba(30,41,55,.5);
        }
        .guide-header h3 { font-size: 16px; font-weight: 700; color: #fff; display: flex; align-items: center; gap: 8px; }
        .guide-body { padding: 24px; overflow-y: auto; flex: 1; }
        .guide-section { margin-bottom: 24px; }
        .guide-section h4 {
          display: flex; align-items: center; gap: 8px;
          font-size: 15px; font-weight: 700; color: #fff; margin-bottom: 12px;
        }
        .guide-num {
          width: 22px; height: 22px; border-radius: 50%;
          display: inline-grid; place-items: center;
          color: #fff; font-size: 11px; font-weight: 800;
        }
        .bg-indigo { background: #6366f1; }
        .bg-purple { background: #9333ea; }
        .guide-section ul { list-style: disc; padding-left: 24px; }
        .guide-section li { font-size: 14px; color: #cbd5e1; line-height: 1.7; margin-bottom: 6px; }
        .guide-section li strong { color: #fff; }
        .guide-warning {
          background: rgba(239,68,68,.1); border: 1px solid rgba(239,68,68,.2);
          padding: 16px; border-radius: 14px;
        }
        .guide-warning h4 { font-size: 14px; font-weight: 700; color: #f87171; display: flex; align-items: center; gap: 6px; margin-bottom: 8px; }
        .guide-warning p { font-size: 13px; color: #fca5a5; line-height: 1.6; }
        .guide-warning p strong { color: #fff; }
        .guide-footer {
          padding: 16px 24px; border-top: 1px solid #334155;
          background: rgba(30,41,55,.3); text-align: center;
        }

        /* Toast */
        .toast-container { position: fixed; top: 16px; right: 16px; z-index: 100; }
        .toast {
          display: flex; align-items: center; gap: 8px;
          padding: 12px 20px; border-radius: 14px;
          color: #fff; font-size: 14px; font-weight: 600;
          box-shadow: 0 8px 24px rgba(0,0,0,.4);
          animation: slideDown .3s ease-out;
        }
        .toast-success { background: #059669; }
        .toast-error { background: #dc2626; }
        .toast-info { background: #334155; }

        .text-indigo { color: #818cf8; }

        /* Animations */
        @keyframes fadeSlideUp { from { opacity: 0; transform: translateY(24px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes scaleIn { from { opacity: 0; transform: scale(.92); } to { opacity: 1; transform: scale(1); } }
        @keyframes scan { 0% { transform: translateX(-100%); } 100% { transform: translateX(100%); } }
        @keyframes slideDown { from { opacity: 0; transform: translateY(-12px); } to { opacity: 1; transform: translateY(0); } }

        /* Responsive */
        @media (max-width: 480px) {
          .app-header { padding: 20px 12px 12px; }
          .logo-icon { width: 40px; height: 40px; font-size: 16px; border-radius: 12px; }
          .logo-title { font-size: 1.3rem; }
          .app-main { padding: 0 10px 32px; }
          .login-card { padding: 20px 16px; }
          .field-select, .field-input { padding: 12px 14px; font-size: 14px; }
          .field-input { padding-left: 40px; }
          .card-actions { flex-direction: column; }
          .btn { width: 100%; padding: 13px 16px; }
          .inbox-top { padding: 12px 14px; }
          .user-avatar { width: 36px; height: 36px; font-size: 14px; }
          .user-email { font-size: 13px; }
          .email-row { padding: 14px 16px; }
          .email-from { font-size: 13px; }
          .email-subject { font-size: 13px; }
          .inbox-body { max-height: 55vh; }
          .modal-header { padding: 16px; }
          .modal-subject { font-size: 16px; }
          .guide-body { padding: 16px; }
        }
        @media (min-width: 768px) {
          .app-header { padding: 40px 20px 20px; }
          .login-card { padding: 36px 32px; }
          .inbox-body { max-height: 65vh; }
        }
      `}</style>
    </>
  );
};

export default Home;
