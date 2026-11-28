import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://dorkar-alpha.vercel.app";
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/products", "/stores", "/store/", "/categories/", "/sell"],
        disallow: ["/admin", "/seller", "/api/", "/account"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
