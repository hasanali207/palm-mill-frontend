import Script from "next/script";

/* Google Analytics from dashboard → Website → SEO & sharing.
   Put once in the public site layout:
     <WebsiteAnalytics id={site?.settings.googleAnalyticsId} />          */

export default function WebsiteAnalytics({ id }: { id?: string | null }) {
  if (!id || !/^(G|GT|UA|AW)-[A-Z0-9-]+$/i.test(id)) return null;
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${id}`} strategy="afterInteractive" />
      <Script id="ga-init" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${id}');`}
      </Script>
    </>
  );
}
