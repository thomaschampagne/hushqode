import type { JSX } from "@solidjs/web";

const CSP = [
  "default-src 'none'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "connect-src 'none'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

export default function Document(props: {
  children?: JSX.Element;
}): JSX.Element {
  return (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#0b0d12" />
        <meta name="color-scheme" content="dark light" />
        <meta name="description" content="Offline QR generator and local secret transfer." />
        {import.meta.env.PROD ? <meta http-equiv="content-security-policy" content={CSP} /> : null}
        <link rel="manifest" href={`${import.meta.env.BASE_URL}manifest.webmanifest`} />
        <link rel="icon" type="image/svg+xml" href={`${import.meta.env.BASE_URL}favicon.svg`} />
        <link rel="apple-touch-icon" href={`${import.meta.env.BASE_URL}icons/icon-192.png`} />
        <title>Hushqode</title>
      </head>
      <body>{props.children}</body>
    </html>
  );
}
