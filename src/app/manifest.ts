import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "胡闹厨房 Cook for Me",
    short_name: "胡闹厨房",
    description: "把每一道家常菜做明白",
    start_url: "/",
    display: "standalone",
    background_color: "#fffaf4",
    theme_color: "#b83d16",
    lang: "zh-CN",
    icons: [
      { src: "/icon", sizes: "512x512", type: "image/png" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
    shortcuts: [
      { name: "找菜谱", url: "/discover" },
      { name: "问小厨", url: "/assistant" },
      { name: "我的收藏", url: "/favorites" },
    ],
  };
}
