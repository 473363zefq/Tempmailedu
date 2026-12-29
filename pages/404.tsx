import type { NextPage } from "next";
import Head from "next/head";
import Link from "next/link";

const VercelLogo = () => (
  <svg height="22" viewBox="0 0 76 65" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M37.5274 0L75.0548 65H0L37.5274 0Z" fill="currentColor"/>
  </svg>
);

const ErrorLayout = ({ code, title, children }: { code: string; title: string; children?: React.ReactNode }) => (
  <>
    <Head>
      <title>{code} — {title}</title>
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    </Head>
    <div style={{
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
      background: '#000', color: '#ededed', minHeight: '100vh', display: 'flex',
      flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      padding: '0 20px', textAlign: 'center',
    }}>
      <div style={{ maxWidth: 580, width: '100%' }}>
        <div style={{ marginBottom: 40 }}>
          <h1 style={{
            fontSize: 'clamp(96px, 20vw, 200px)', fontWeight: 800, lineHeight: 1,
            margin: 0, letterSpacing: '-0.05em',
            background: 'linear-gradient(180deg, #fff 0%, rgba(255,255,255,0.35) 100%)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
            backgroundClip: 'text',
          }}>
            {code}
          </h1>
        </div>
        <div style={{ marginBottom: 40 }}>
          <h2 style={{
            fontSize: 24, fontWeight: 500, lineHeight: '32px',
            margin: '0 0 16px', color: '#ededed',
          }}>
            {title}
          </h2>
          <p style={{
            fontSize: 14, lineHeight: '24px', margin: 0, color: '#a1a1a1',
          }}>
            {children}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 16, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link href="/" style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            background: '#fff', color: '#000', fontWeight: 500,
            padding: '0 16px', height: 40, borderRadius: 8,
            fontSize: 14, textDecoration: 'none', transition: 'opacity .2s',
          }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
            Trang chủ
          </Link>
          <button onClick={() => window.location.reload()} style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            background: 'transparent', color: '#ededed', fontWeight: 500,
            border: '1px solid #333', padding: '0 16px', height: 40,
            borderRadius: 8, fontSize: 14, cursor: 'pointer', transition: 'border-color .2s',
            fontFamily: 'inherit',
          }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
            Thử lại
          </button>
        </div>
      </div>
      <footer style={{
        position: 'fixed', bottom: 24, left: 0, right: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        gap: 6, fontSize: 13, color: '#666',
      }}>
        <VercelLogo /> Deployed on Vercel
      </footer>
    </div>
  </>
);

const Custom404: NextPage = () => (
  <ErrorLayout code="404" title="TRANG NÀY KHÔNG TỒN TẠI.">
    Trang bạn tìm kiếm có thể đã bị xóa, đổi tên, hoặc tạm thời không khả dụng.
  </ErrorLayout>
);
export default Custom404;
