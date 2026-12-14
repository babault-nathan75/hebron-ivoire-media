import { z } from "zod";

export const HOME_BANNERS_KEY = "homeBanners";
export const MAX_HOME_BANNERS = 12;

const webAddress = z.string().trim().max(2000).refine((value) => {
  if (/[\\\s]/.test(value)) return false;
  if (value.startsWith("/")) return !value.startsWith("//");
  return /^https?:\/\//i.test(value) && URL.canParse(value);
}, "Saisissez une adresse HTTP(S) ou un chemin du site commençant par /.");

export const bannerListSchema = z.array(z.object({
  image: webAddress,
  href: z.string().trim().pipe(webAddress.or(z.literal(""))).default(""),
})).max(MAX_HOME_BANNERS);

export type HomeBanner = z.infer<typeof bannerListSchema>[number];
